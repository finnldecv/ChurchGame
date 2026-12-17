import { useState, type FormEvent } from "react";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from "@church/shared";
import { joinChurch } from "../../net/connection";
import { getStoredName } from "../../net/displayName";
import { useConnectionStore } from "../../stores/connectionStore";
import { useSceneStore } from "../../stores/sceneStore";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { TextField } from "../components/TextField";
import { checkName, isJoinModalVisible } from "../joinState";

const noop = () => undefined;

export function JoinModal() {
  const sceneReady = useSceneStore((state) => state.ready);
  const status = useConnectionStore((state) => state.status);
  const errorMessage = useConnectionStore((state) => state.errorMessage);
  const connectionLost = useConnectionStore((state) => state.connectionLost);
  const [name, setName] = useState(() => getStoredName() ?? "");
  const [nameError, setNameError] = useState<string | undefined>();

  const connecting = status === "connecting";

  const validate = () => {
    const result = checkName(name);
    setNameError(result.ok ? undefined : result.message);
    return result;
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (connecting) return;
    const result = validate();
    if (result.ok) void joinChurch(result.name);
  };

  return (
    <Modal
      open={isJoinModalVisible({ sceneReady, status })}
      onOpenChange={noop}
      dismissible={false}
      title="Welcome to the church"
      description="Enter a display name to join the church."
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Your name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            if (name) validate();
          }}
          help={`${DISPLAY_NAME_MIN}–${DISPLAY_NAME_MAX} characters`}
          error={nameError}
          autoComplete="nickname"
          autoFocus
          disabled={connecting}
        />
        {status === "error" && (
          <p role="alert" className="text-state-error text-sm">
            {errorMessage ?? "Could not connect to server"}
          </p>
        )}
        <Button type="submit" disabled={connecting}>
          {connecting
            ? "Joining…"
            : status === "error"
              ? connectionLost
                ? "Rejoin"
                : "Retry"
              : "Enter the church"}
        </Button>
      </form>
    </Modal>
  );
}
