/**
 * The remote players currently drawn as rigs (Spec 31). `RemoteRigs` writes it after each
 * selection; the instanced capsules in `RemotePlayers` skip these ids, so nobody is drawn twice.
 * Empty when the model is missing or broken, which puts every remote player back on the capsule.
 */
export const riggedIds = new Set<string>();
