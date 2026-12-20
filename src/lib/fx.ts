/** Tiny event bus for cross-component visual effects (fly-to-orb, splash, bursts). */
type Handler<T> = (payload: T) => void;

export interface FxEvents {
  fly: { from: DOMRect; foodName: string; category?: import("./types").FoodCategory };
  splash: { strength: number };
  slosh: { velocity: number };
  burst: { x: number; y: number; color: string };
}

const listeners: { [K in keyof FxEvents]?: Set<Handler<FxEvents[K]>> } = {};

export const fx = {
  on<K extends keyof FxEvents>(k: K, h: Handler<FxEvents[K]>) {
    (listeners[k] ??= new Set() as never).add(h as never);
    return () => { listeners[k]!.delete(h as never); };
  },
  emit<K extends keyof FxEvents>(k: K, payload: FxEvents[K]) {
    listeners[k]?.forEach((h) => (h as Handler<FxEvents[K]>)(payload));
  },
};
