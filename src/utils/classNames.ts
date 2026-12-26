// joins class names, skips the empty and falsy ones
export const classNames = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");
