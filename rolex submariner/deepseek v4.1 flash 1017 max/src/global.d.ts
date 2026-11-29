/**
 * React 19 removed the implicit global JSX namespace. The renderer code uses the
 * conventional `JSX.Element` return annotation, so re-alias it here.
 */
declare namespace JSX {
  type Element = import("react").JSX.Element;
  interface ElementClass extends import("react").JSX.ElementClass {}
  interface ElementAttributesProperty extends import("react").JSX.ElementAttributesProperty {}
  interface ElementChildrenAttribute extends import("react").JSX.ElementChildrenAttribute {}
  interface IntrinsicAttributes extends import("react").JSX.IntrinsicAttributes {}
  interface IntrinsicClassAttributes<T> extends import("react").JSX.IntrinsicClassAttributes<T> {}
  interface IntrinsicElements extends import("react").JSX.IntrinsicElements {}
}
