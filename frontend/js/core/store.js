export function store(initialState = {}) {
  const subscribers = new Set();
  const state = new Proxy({ ...initialState }, {
    set(target, property, value) {
      const previous = target[property];
      target[property] = value;
      if (previous !== value) {
        subscribers.forEach(subscriber => subscriber(state, property, value, previous));
      }
      return true;
    }
  });

  Object.defineProperty(state, 'subscribe', {
    enumerable: false,
    value(subscriber) {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    }
  });

  return state;
}