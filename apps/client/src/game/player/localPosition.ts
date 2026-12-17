/**
 * Where the local avatar is, feet position, refreshed every frame by `MovementBroadcaster`.
 * Plain fields in a module (not a store): it changes every frame and only the 3D layer reads it.
 */
export const localPosition = { x: 0, y: 0, z: 0 };
