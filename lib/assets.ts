export function assetUrl(file: string): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/assets/${file}`;
}

export const BOARD_ART = {
  '2d': assetUrl('board.webp'),
  '3d': assetUrl('board3d.webp'),
} as const;
