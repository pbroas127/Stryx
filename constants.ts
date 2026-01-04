
export const SQUARE_SIZE = 2;
export const BOARD_SIZE = 8;
export const HALF_BOARD = (BOARD_SIZE * SQUARE_SIZE) / 2;

export const PIECE_MODELS: Record<string, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King'
};

export const COLORS = {
  white: '#F0F0F0', // Clean Off-white
  black: '#2A2A2A', // Metallic Charcoal
  highlight: '#4ade80',
  capture: '#ef4444',
  selected: '#3b82f6'
};

export const CAMERA_VIEWS = {
  white: { position: [0, 10, 13] as [number, number, number], lookAt: [0, -1, -1] as [number, number, number] },
  black: { position: [0, 10, -13] as [number, number, number], lookAt: [0, -1, 1] as [number, number, number] }
};
