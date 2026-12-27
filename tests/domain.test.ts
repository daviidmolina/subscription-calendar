import { describe, expect, it } from 'vitest';
import { categoryOf, recognizeService, recognizeBill, searchCatalog, SERVICES } from '@/data/catalog';
import { BILLS } from '@/data/bills';
import { groupId, newCode, readCode, seal, unseal } from '@/data/groupsApi';
import { demoSubscriptions } from '@/data/demo';
import { BackupError, createBackup, parseBackup } from '@/domain/backup';
import { chargeDate, chargesInMonth, formatCharge, groupByDay, nextCharges, summarizeMonth } from '@/domain/charges';
import { daysInMonth, monthIndex, relativeDay, toIso, weekdayOf } from '@/domain/date';
import { applyContent, cleanName, contentOf, isOwnCost, isPaid, markPaid, mergeContent, ownCents, partOf, readContent, rebaseDraft, sameContent, type GroupContent, type GroupItem, type Member } from '@/domain/groups';
import { formatEuros, parseEuros, typeAmount } from '@/domain/money';
import { computeStats } from '@/domain/stats';
import { GLYPHS } from '@/ui/glyphs';
import type { Subscription } from '@/domain/types';
import { buildWidgetSnapshot } from '@/domain/widgetSnapshot';

const sub = (o: Partial<Subscription> = {}): Subscription => ({
  id: o.name ?? 'a', name: 'A', amountCents: 1000, cadence: 'monthly', day: 1, month: 1,
  icon: { kind: 'initial' }, color: '#112233', paused: false, createdAt: '2026-01-01T00:00:00Z', ...o,
});
const d = (year: number, month: number, day: number) => ({ year, month, day });
const iso = (s: Subscription, y: number, m: number) => { const c = chargeDate(s, monthIndex(y, m)); return c && toIso(c); };

describe('fechas', () => {
  it('coincide con Date durante 1999-2101', () => {
    for (let y = 1999; y <= 2101; y++) for (let m = 1; m <= 12; m++) {
      const real = new Date(Date.UTC(y, m, 0));
      expect(daysInMonth(y, m)).toBe(real.getUTCDate());
      expect(weekdayOf(d(y, m, 1))).toBe((new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7);
    }
  });
  it('conserva el día 31 tras los meses cortos', () => {
    const s = sub({ day: 31 });
    expect([1, 2, 3, 4, 5].map((m) => iso(s, 2027, m))).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
    expect(iso(s, 2028, 2)).toBe('2028-02-29');
    expect(iso(s, 2100, 2)).toBe('2100-02-28');
  });
  it('trata los pagos anuales, incluido el 29 de febrero', () => {
    const s = sub({ cadence: 'yearly', month: 2, day: 29 });
    expect(iso(s, 2027, 2)).toBe('2027-02-28');
    expect(iso(s, 2028, 2)).toBe('2028-02-29');
    expect(iso(s, 2028, 3)).toBeNull();
  });
  it('expresa el tiempo restante, también entre años y con cambio de hora', () => {
    expect(relativeDay(d(2026, 12, 31), d(2027, 1, 1))).toBe('Mañana');
    expect(relativeDay(d(2026, 12, 25), d(2026, 12, 28))).toBe('En 3 días');
    expect(relativeDay(d(2026, 3, 28), d(2026, 3, 30))).toBe('En 2 días');
    expect(relativeDay(d(2026, 3, 2), d(2026, 3, 2))).toBe('Hoy');
    expect(relativeDay(d(2026, 3, 2), d(2026, 2, 27))).toBe('Hace 3 días');
  });
});

describe('importes', () => {
  it('el teclado numérico nunca deja un importe mal formado', () => {
    const type = (keys: string, from = '') => [...keys].reduce((value, key) => typeAmount(value, key === '<' ? 'back' : key), from);
    expect(type('17,99')).toBe('17,99');
    expect(type('17,995')).toBe('17,99');
    expect(type(',5')).toBe('0,5');
    expect(type('007')).toBe('7');
    expect(type('1,,2')).toBe('1,2');
    expect(type('<')).toBe('');
    expect(type('<<<<', '1.234,50')).toBe('123');
    expect(parseEuros(type('99999999999999'))).not.toBeNull();
  });
  it('lee formatos europeos sin coma flotante', () => {
    const cases: [string, number | null][] = [
      ['13,99', 1399], ['13.99', 1399], ['1.234,50', 123450], ['1.234', 123400], ['1234', 123400], ['12,5 €', 1250], ['0,29', 29],
      [',5', 50], ['1,005', null], ['abc', null], ['', null], ['-3', null], ['1,2,3', null], ['12.34,5', null], [',', null], ['.', null],
    ];
    for (const [text, cents] of cases) expect([text, parseEuros(text)]).toEqual([text, cents]);
    for (let c = 1; c < 20000; c += 7) expect(parseEuros(formatEuros(c))).toBe(c);
  });
  it('escribe formato europeo', () => {
    expect(formatEuros(12784)).toBe('127,84\u00a0€');
    expect(formatEuros(123456)).toBe('1.234,56\u00a0€');
    expect(formatEuros(0)).toBe('0,00\u00a0€');
  });
});

describe('resumen del mes', () => {
  const subs = [sub({ name: 'x', day: 10, amountCents: 1010 }), sub({ name: 'y', day: 15, amountCents: 2020 }), sub({ name: 'z', day: 31, amountCents: 3030 }), sub({ name: 'p', day: 20, paused: true })];
  const now = d(2026, 11, 15);
  it('en el mes actual cuenta hoy y lo que queda', () => {
    const s = summarizeMonth(subs, monthIndex(2026, 11), now);
    expect([s.tense, s.headlineCents, s.totalCents, s.listed.length]).toEqual(['current', 5050, 6060, 2]);
  });
  it('en meses pasados y futuros muestra el total', () => {
    expect(summarizeMonth(subs, monthIndex(2026, 10), now)).toMatchObject({ tense: 'past', headlineCents: 6060 });
    expect(summarizeMonth(subs, monthIndex(2027, 1), now)).toMatchObject({ tense: 'future', headlineCents: 6060 });
  });
  it('agrupa coincidencias por día y ordena', () => {
    const c = chargesInMonth([sub({ name: '30', day: 30 }), sub({ name: '31', day: 31 }), sub({ name: '29', day: 29 }), sub({ name: '2', day: 2 })], monthIndex(2027, 2));
    expect(c.map((x) => x.date.day)).toEqual([2, 28, 28, 28]);
    expect(groupByDay(c).get(28)).toHaveLength(3);
  });
  it('encuentra el próximo cargo anual aunque el de este año ya haya pasado', () => {
    const [c] = nextCharges([sub({ cadence: 'yearly', month: 11, day: 14 })], now, 3);
    expect(toIso(c!.date)).toBe('2027-11-14');
    expect(nextCharges(subs, now, 3).map((x) => toIso(x.date))).toEqual(['2026-11-15', '2026-11-30', '2026-12-10']);
    expect(nextCharges([], now, 3)).toEqual([]);
  });
});

describe('estadísticas', () => {
  it('cuadran entre sí', () => {
    const now = d(2026, 12, 27);
    const st = computeStats(demoSubscriptions(now), now);
    expect(st.yearlyCents).toBe(st.forecast.reduce((a, f) => a + f.cents, 0));
    expect(st.yearlyCents).toBe(st.distribution.reduce((a, c) => a + c.yearlyCents, 0));
    expect(st.distribution.reduce((a, c) => a + c.share, 0)).toBeCloseTo(1);
    expect(st.monthlyRecurringCents * 12 + 4990 + 9900).toBe(st.yearlyCents);
    expect(st.monthlyAverageCents).toBe(Math.round(st.yearlyCents / 12));
    expect([st.activeCount, st.pausedCount]).toEqual([15, 1]);
  });
  it('soporta no tener datos', () => {
    expect(computeStats([], d(2026, 1, 1))).toMatchObject({ yearlyCents: 0, monthlyAverageCents: 0, distribution: [] });
  });
});

describe('copia de seguridad', () => {
  it('hace el viaje de ida y vuelta', () => {
    const subs = demoSubscriptions(d(2026, 12, 27));
    expect(parseBackup(JSON.stringify(createBackup(subs)))).toEqual(subs);
  });
  it('rechaza archivos ajenos, dañados o alterados', () => {
    const wrap = (x: unknown) => JSON.stringify({ app: 'al-dia', version: 1, subscriptions: [x] });
    for (const bad of ['', '{', '[]', '{"app":"otra"}', wrap({ ...sub(), amountCents: 1.5 }), wrap({ ...sub(), day: 32 }), wrap({ ...sub(), amountCents: -5 }), wrap(null), '{"app":"al-dia","version":99,"subscriptions":[]}'])
      expect(() => parseBackup(bad)).toThrow(BackupError);
  });
});

describe('catálogo', () => {
  it('conserva la categoría del servicio aunque se cambie su icono', () => {
    const icon = { kind: 'glyph', id: 'gym' } as const;
    expect(categoryOf(sub({ name: 'Spotify', icon }))).toBe(recognizeService('Spotify')!.category);
    expect(categoryOf(sub({ name: 'Gimnasio', icon }))).toBe('otros');
  });
  it('tiene logotipo local para cada servicio', () => {
    for (const s of SERVICES) expect(s.logo, s.id).toContain('<svg');
    expect(new Set(SERVICES.map((s) => s.id)).size).toBe(SERVICES.length);
  });
  it('reconoce por nombre', () => {
    const id = (n: string) => recognizeService(n)?.id;
    expect(['netflix', 'NETFLIX ', 'Disney plus', 'prime', 'Spotify Duo', 'Office 365', 'HBO'].map(id)).toEqual(['netflix', 'netflix', 'disney-plus', 'amazon-prime', 'spotify', 'microsoft-365', 'hbo-max']);
    expect(['', 'Gimnasio', 'Net', 'Máxima'].map(id)).toEqual([undefined, undefined, undefined, undefined]);
    expect(searchCatalog('mus').map((s) => s.id)).toContain('apple-music');
  });
});

it('los datos de los widgets coinciden con la pantalla principal', () => {
  const now = d(2026, 12, 27);
  const subs = demoSubscriptions(now);
  const snap = buildWidgetSnapshot(subs, now, 'papel');
  const month = summarizeMonth(subs, monthIndex(2026, 12), now);
  expect(snap.pendingCents).toBe(month.headlineCents);
  expect(snap.next).toHaveLength(3);
  expect(snap.month.days.reduce((a, x) => a + x.colors.length, 0)).toBe(month.charges.length);
  expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
});

describe('recibos', () => {
  const months = (s: Subscription) => Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => iso(s, 2027, m));
  it('se cobran en los meses que tocan, también al cambiar de año', () => {
    expect(months(sub({ cadence: 'bimonthly', month: 12 }))).toEqual([2, 4, 6, 8, 10, 12]);
    expect(months(sub({ cadence: 'quarterly', month: 11 }))).toEqual([2, 5, 8, 11]);
    expect(months(sub({ cadence: 'semiannual', month: 9 }))).toEqual([3, 9]);
    expect(iso(sub({ cadence: 'quarterly', month: 11, day: 31 }), 2028, 2)).toBe('2028-02-29');
  });
  it('las estadísticas cuadran con cualquier periodicidad', () => {
    const subs = (['monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly'] as const).map((cadence, i) => sub({ name: cadence, cadence, month: i + 3, amountCents: 1001 }));
    const st = computeStats(subs, d(2026, 12, 27));
    expect(st.yearlyCents).toBe(1001 * (12 + 6 + 4 + 2 + 1));
    expect(st.yearlyCents).toBe(st.forecast.reduce((a, f) => a + f.cents, 0));
  });
  it('el importe real solo cambia su mes', () => {
    const luz = sub({ estimated: true, amountCents: 6000, actuals: { '2027-01': 7345 } });
    const [jan] = chargesInMonth([luz], monthIndex(2027, 1));
    const [feb] = chargesInMonth([luz], monthIndex(2027, 2));
    expect([formatCharge(jan!), formatCharge(feb!)]).toEqual(['73,45\u00a0€', '≈\u00a060,00\u00a0€']);
    expect(summarizeMonth([luz], monthIndex(2027, 1), d(2026, 12, 27)).totalCents).toBe(7345);
  });
  it('la copia conserva estimados e importes reales, y descarta los no válidos', () => {
    const luz = sub({ cadence: 'bimonthly', estimated: true, actuals: { '2027-01': 7345, '2027-03': 0 } });
    expect(parseBackup(JSON.stringify(createBackup([luz])))).toEqual([luz]);
    const dirty = { ...luz, actuals: { '2027-13': 5, '2027-01': 1.5, '2027-02': 10 } };
    expect(parseBackup(JSON.stringify(createBackup([dirty])))[0]!.actuals).toEqual({ '2027-02': 10 });
  });
  it('sigue leyendo las copias de la versión 1 sin cambiar nada', () => {
    const subs = demoSubscriptions(d(2026, 12, 27));
    expect(parseBackup(JSON.stringify({ app: 'al-dia', version: 1, subscriptions: subs }))).toEqual(subs);
  });
  it('el catálogo es coherente y se reconoce por nombre o compañía', () => {
    expect(new Set(BILLS.map((b) => b.id)).size).toBe(BILLS.length);
    for (const b of BILLS) {
      expect(GLYPHS[b.glyph], b.id).toBeDefined();
      expect(recognizeBill(b.name)?.id).toBe(b.id);
    }
    expect(['Endesa', 'luz', 'Luz de la playa', 'Digi', 'Movistar', 'Netflix'].map((n) => recognizeBill(n)?.id)).toEqual(['luz', 'luz', 'luz', 'fibra-movil', undefined, undefined]);
    expect(recognizeService('Movistar')?.id).toBe('movistar');
    expect(searchCatalog('net')[0]!.id).toBe('netflix');
    expect(categoryOf(sub({ name: 'Piso', icon: { kind: 'glyph', id: 'alquiler' } }))).toBe('hogar');
  });
});

describe('grupos', () => {
  const now = d(2026, 12, 27);
  const people = (...names: string[]): Member[] => names.map((name) => ({ id: name, name, joined: true }));
  const plan = (members: Member[], me: string, shares?: Record<string, number>, group = 'g') => ({ group, payer: 'ana', ...(shares && { shares }), part: partOf(members, me, shares) });
  const six = people('ana', 'bea', 'carl', 'dan', 'eva', 'fer');
  const spotify = sub({ name: 'spotify', amountCents: 2099, day: 28, shared: plan(six, 'bea') });
  const others = sub({ name: 'gas', amountCents: 5000, day: 29, shared: plan(six, 'bea', { ana: 1 }) });
  const own = sub({ name: 'netflix', amountCents: 1399, day: 31 });

  it('las partes suman siempre el recibo exacto', () => {
    for (const shares of [undefined, { ana: 1, bea: 2 }, { ana: 3, carl: 1, fer: 7 }, { nadie: 1 }] as (Record<string, number> | undefined)[])
      for (const cents of [0, 1, 5, 2099, 80000, 99_999_999]) {
        const parts = six.map((m) => ownCents({ shared: plan(six, m.id, shares) }, cents));
        expect(parts.reduce((a, b) => a + b, 0)).toBe(cents);
        if (!shares) expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
      }
  });
  it('solo suma la parte propia en resumen, estadísticas y widgets', () => {
    const all = [spotify, others, own];
    const mine = ownCents(spotify, 2099) + 1399;
    const s = summarizeMonth(all, monthIndex(2026, 12), now);
    expect([s.totalCents, s.listed.length, s.ownCount]).toEqual([mine, 3, 2]);
    expect(formatCharge(s.charges[1]!)).toBe('50,00\u00a0€');
    expect(nextCharges(all, now, 3).map((c) => c.subscription.name)).toEqual(['spotify', 'netflix', 'spotify']);
    expect(buildWidgetSnapshot(all, now, 'papel')).toMatchObject({ pendingCount: 2, pendingCents: mine });
    const st = computeStats(all, now);
    expect(st.yearlyCents).toBe(mine * 12);
    expect(st.yearlyCents).toBe(st.forecast.reduce((a, f) => a + f.cents, 0));
    expect(computeStats([others], now)).toMatchObject({ activeCount: 0, yearlyCents: 0, ranking: [] });
  });
  it('cada grupo recibe solo lo suyo y cada persona ve su parte', () => {
    const home = { ...sub({ name: 'luz' }), shared: plan(six, 'bea', undefined, 'casa') };
    const sent = contentOf({ id: 'g', name: 'Amigos', members: six }, [spotify, own, home, { ...others, nota: 'privada' } as Subscription]);
    expect(sent.items.map((i) => i.name)).toEqual(['gas', 'spotify']);
    expect(JSON.stringify(sent)).not.toMatch(/netflix|luz|casa|privada|part"/);
    const received = applyContent([own], { id: 'g', me: 'ana' }, sent, new Set(), () => 'n');
    expect(received[0]).toBe(own);
    expect(isOwnCost(received[1]!)).toBe(true);
    expect(contentOf({ id: 'g', name: 'Amigos', members: six }, received)).toEqual(sent);
  });
  it('no toca gastos personales ni de otro grupo, ni siquiera con el mismo identificador', () => {
    const sent = contentOf({ id: 'g', name: 'G', members: six }, [spotify]);
    const personal = sub({ id: 'spotify', name: 'Mi Spotify' });
    const result = applyContent([personal], { id: 'g', me: 'bea' }, sent, new Set(), () => 'nuevo');
    expect(result.map((s) => [s.id, s.name])).toEqual([['nuevo', 'Mi Spotify'], ['spotify', 'spotify']]);
    expect(applyContent([personal], { id: 'g', me: 'bea' }, { ...sent, items: [] }, new Set(), () => 'x')).toEqual([personal]);
  });
  it('marca pagos por cobro y persona, y olvida los antiguos', () => {
    const paid = markPaid({ '2025-01|bea': 1, '2026-01|bea': 1 }, '2027-01', { bea: true, carl: true });
    expect(paid).toEqual({ '2026-01|bea': 1, '2027-01|bea': 1, '2027-01|carl': 1 });
    expect(isPaid({ ...spotify.shared!, paid }, '2027-02', 'bea')).toBe(false);
    expect(markPaid({ '2027-01|bea': 1 }, '2027-01', { bea: false })).toBeUndefined();
  });

  const content = contentOf({ id: 'g', name: 'G', members: six }, [spotify, others]);
  const edit = (id: string, change: Partial<GroupItem>): GroupContent => ({ ...content, items: content.items.map((i) => (i.id === id ? { ...i, ...change } : i)) });
  const without = (id: string) => ({ ...content, items: content.items.filter((i) => i.id !== id) });

  it('une cambios de varias personas en el mismo gasto', () => {
    const merged = mergeContent(
      content,
      { ...edit('gas', { amountCents: 6500, paid: { '2027-01|bea': 1 }, actuals: { '2027-02': 6200 } }), name: 'Casa' },
      { ...edit('gas', { day: 9, paid: { '2027-01|carl': 1 }, actuals: { '2027-01': 6111 } }), members: people('ana', 'bea', 'gus') },
    );
    expect(merged.items[0]).toMatchObject({ amountCents: 6500, day: 9, paid: { '2027-01|bea': 1, '2027-01|carl': 1 }, actuals: { '2027-01': 6111, '2027-02': 6200 } });
    expect([merged.name, merged.members.map((m) => m.id)]).toEqual(['Casa', ['ana', 'bea', 'gus']]);
  });
  it('propaga altas y bajas, y una edición gana a un borrado', () => {
    expect(mergeContent(content, without('gas'), content).items.map((i) => i.id)).toEqual(['spotify']);
    expect(mergeContent(content, content, without('gas')).items.map((i) => i.id)).toEqual(['spotify']);
    expect(mergeContent(content, without('gas'), edit('gas', { day: 3 })).items).toHaveLength(2);
    expect(mergeContent(content, edit('gas', { day: 3 }), without('gas')).items).toHaveLength(2);
  });
  it('todos los móviles acaban igual tras editar a la vez en cualquier orden', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 60; round++) {
      let server = content;
      const phones = [0, 1, 2].map(() => ({ base: content, local: content }));
      const sync = (p: (typeof phones)[number]) => { server = p.base = p.local = mergeContent(p.base, p.local, server); };
      for (let step = 0; step < 25; step++) {
        const p = phones[random(3)]!;
        const items = [...p.local.items];
        const at = random(items.length + 1);
        const action = random(4);
        if (action === 0) sync(p);
        else if (!items[at]) items.push({ ...content.items[0]!, id: `n${round}-${step}` });
        else if (action === 1) items.splice(at, 1);
        else items[at] = { ...items[at]!, ...(action === 2 ? { amountCents: 1 + random(9999) } : { paid: { [`2027-0${1 + random(9)}|bea`]: 1 as const } }) };
        if (action !== 0) p.local = { ...p.local, items };
      }
      for (const p of [...phones, ...phones]) sync(p);
      for (const p of phones) expect(sameContent(p.local, server)).toBe(true);
    }
  });
  it('al guardar el formulario no deshace lo que ha llegado del grupo mientras estaba abierto', () => {
    const { id: _id, createdAt: _createdAt, paused: _paused, ...opened } = sub({ name: 'Luz', amountCents: 5000, day: 3, month: 1 });
    const current = { ...opened, amountCents: 6200, day: 9 };
    // Aquí solo se cambia el nombre; el mes que propone el formulario en un pago mensual no cuenta.
    expect(rebaseDraft(opened, current, { ...opened, name: 'Luz de casa', month: 12 })).toMatchObject({ name: 'Luz de casa', amountCents: 6200, day: 9, month: 1, estimated: false });
    expect(rebaseDraft(opened, current, { ...opened, amountCents: 7000, estimated: true })).toMatchObject({ amountCents: 7000, day: 9, estimated: true });
    expect(rebaseDraft(opened, opened, { ...opened, cadence: 'yearly', month: 6 })).toMatchObject({ cadence: 'yearly', day: 3, month: 6 });
  });
  it('un nombre recortado se lee igual que se escribió', () => {
    const name = cleanName(`${'a'.repeat(29)} bcd`);
    expect(cleanName(name)).toBe(name);
  });
  it('rechaza el contenido entero si algo no se entiende', () => {
    expect(readContent(JSON.parse(JSON.stringify(content)))).toEqual(content);
    expect(readContent({ ...content, items: [...content.items, { id: 'x' }] })).toBeNull();
    expect(readContent({ ...content, members: [{}] })).toBeNull();
    expect(readContent([])).toBeNull();
  });
  it('cifra con el código y lo reconoce dentro de un mensaje', async () => {
    const code = newCode();
    const sealed = await seal(code, content);
    expect(atob(sealed.split('.')[1]!)).not.toContain('spotify');
    expect(await unseal(code, sealed)).toEqual(content);
    await expect(unseal(newCode(), sealed)).rejects.toThrow();
    expect(await groupId(code)).toMatch(/^[0-9a-f]{24}$/);
    for (const text of [code, code.toLowerCase(), code.replaceAll('-', ''), ` ${code}\n`, `Únete a «Casa» en Al día (https://subscription-calendar-elm.pages.dev). Entra en Ajustes › Grupos y pega este código: ${code}`])
      expect(readCode(text)).toBe(code);
    expect(readCode(`Únete a «Perro gatos raton leche». Pega este código: ${code}`)).toBe(code);
    for (const text of ['', 'hola', code.slice(0, -1), `${code}7`]) expect(readCode(text)).toBeNull();
  });
  it('la copia conserva el reparto, y las anteriores se leen como personales', () => {
    const subs = [{ ...spotify, shared: { ...spotify.shared!, paid: { '2027-01|bea': 1 as const } } }, others, own];
    expect(parseBackup(JSON.stringify(createBackup(subs)))).toEqual(subs);
    expect(parseBackup(JSON.stringify({ app: 'al-dia', version: 2, subscriptions: [own] }))).toEqual([own]);
    for (const shared of ['half', { group: 'g' }, { group: 'g', part: [2, 1, 3] }, { group: 'g', part: [0, 2, 1] }])
      expect(parseBackup(JSON.stringify(createBackup([{ ...own, shared: shared as never }])))).toEqual([own]);
  });
});
