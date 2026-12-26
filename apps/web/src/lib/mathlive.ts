export interface VirtualKeyboardLike {
  visible: boolean;
  show: (options?: { animate?: boolean }) => void;
  hide: (options?: { animate?: boolean }) => void;
  addEventListener: (type: string, listener: (event: Event) => void) => void;
  removeEventListener: (type: string, listener: (event: Event) => void) => void;
}

let loader: Promise<void> | null = null;

/**
 * 按需加载 MathLive（约 800KB）及其静态样式，只在打开公式面板时下载。
 * 字体由 mathlive/static.css 引用的本地 hashed 字体文件提供，不访问外部 CDN（符合 CSP）。
 */
export function loadMathLive(): Promise<void> {
  if (!loader) {
    loader = Promise.all([import('mathlive'), import('mathlive/static.css')])
      .then(([mod]) => {
        mod.MathfieldElement.fontsDirectory = null;
        mod.MathfieldElement.soundsDirectory = null;
      })
      .catch((err) => {
        loader = null;
        throw err;
      });
  }
  return loader;
}

export function getVirtualKeyboard(): VirtualKeyboardLike | null {
  if (typeof window === 'undefined') return null;
  return (
    (window as unknown as { mathVirtualKeyboard?: VirtualKeyboardLike }).mathVirtualKeyboard ?? null
  );
}

export function hideVirtualKeyboard(): void {
  getVirtualKeyboard()?.hide({ animate: true });
}
