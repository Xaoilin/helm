import type { Locator } from '@playwright/test';

export async function contrastRatio(locator: Locator): Promise<number> {
  return locator.evaluate(element => {
    function luminance(colour: string) {
      const components = colour.match(/\d+(?:\.\d+)?/gu)?.slice(0, 3).map(Number);
      if (!components || components.length !== 3) throw new Error(`Unsupported colour ${colour}`);
      const [red, green, blue] = components.map(value => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    }

    let surface: Element | null = element;
    while (surface) {
      const background = getComputedStyle(surface).backgroundColor;
      if (background !== 'transparent' && background !== 'rgba(0, 0, 0, 0)') {
        const colours = [luminance(getComputedStyle(element).color), luminance(background)];
        return (Math.max(...colours) + 0.05) / (Math.min(...colours) + 0.05);
      }
      surface = surface.parentElement;
    }
    throw new Error('No rendered background for the contrast check');
  });
}
