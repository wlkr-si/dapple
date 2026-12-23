import { Slot, STACK, compiled, work, type Exports } from './abi';

self.onmessage = async ({ data }) => {
  const { module, memory, control, hand } = data as { module: WebAssembly.Module | ArrayBuffer; memory: WebAssembly.Memory; control: SharedArrayBuffer; hand: number };
  const slots = new Int32Array(control, 0, Slot.Size);
  const reals = new Float64Array(control, Slot.Size * 4);
  while (Atomics.load(slots, Slot.Ready) === 0) Atomics.wait(slots, Slot.Ready, 0);
  const instance = await WebAssembly.instantiate(await compiled(module), { env: { memory } });
  const e = instance.exports as unknown as Exports;
  e.__stack_pointer!.value = slots[Slot.Stacks + hand] + STACK;
  let seen = 0;
  for (;;) {
    Atomics.wait(slots, Slot.Phase, seen);
    seen = Atomics.load(slots, Slot.Phase);
    work(e, slots, reals, hand);
    if (Atomics.add(slots, Slot.Done, 1) + 2 === slots[Slot.Hands]) Atomics.notify(slots, Slot.Done);
  }
};
