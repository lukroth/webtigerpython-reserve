export class PixiHandlerNotInstantiatedError extends Error {
  constructor(msg: string) {
    super(msg);

    // Set the prototype explicitly.
    Object.setPrototypeOf(this, PixiHandlerNotInstantiatedError.prototype);
  }
}
