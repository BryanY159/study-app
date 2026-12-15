export function barClass(p: number): string {
  return p < 60 ? 'low' : p < 75 ? 'mid' : '';
}
