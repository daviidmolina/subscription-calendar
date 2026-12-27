import { motion as base } from 'motion/react';
import type { ComponentType } from 'react';

const noop = () => {};

/**
 * Safari en iOS muestra durante un fotograma el estado inicial de un elemento cuando termina un fundido
 * delegado al navegador (element.animate): la pantalla entera parpadea. Con `onUpdate`, Motion calcula
 * cada fotograma por su cuenta y no hay relevo que pueda fallar.
 */
function steady<P extends object>(Component: ComponentType<P>): ComponentType<P> {
  return function Steady(props: P) {
    return <Component onUpdate={noop} {...props} />;
  };
}

export const motion = {
  button: steady(base.button),
  div: steady(base.div),
  li: steady(base.li),
  section: steady(base.section),
  span: steady(base.span),
  ul: steady(base.ul),
};
