import {
  PRAYER_REQUEST_MAX_LENGTH,
  collapseWhitespace,
  postPrayerRequestSchema,
  prayerTextLength,
} from "@church/shared";
import { useEffect, useId, useRef } from "react";
import {
  deletePrayerRequest,
  fetchPrayerRequests,
  postPrayerRequest,
  prayForRequest,
} from "../../net/prayerApi";
import { usePrayerWallStore } from "../../stores/prayerWallStore";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { PrayerRequestCard } from "./PrayerRequestCard";
import {
  PRAYER_COUNTER_FROM,
  PRAYER_EMPTY_TEXT,
  PRAYER_LOADING_TEXT,
  PRAYER_NAME_NOTE,
  prayerErrorMessage,
} from "./prayerText";

// These helpers call `net/` and write the store. The modal only reads the store and calls them.

async function refresh() {
  const store = usePrayerWallStore.getState();
  const ticket = store.beginLoad();
  try {
    const page = await fetchPrayerRequests();
    usePrayerWallStore.getState().finishLoad(ticket, page.items, page.nextCursor);
  } catch (error) {
    usePrayerWallStore.getState().failLoad(ticket, prayerErrorMessage(error));
  }
}

async function loadMore() {
  const store = usePrayerWallStore.getState();
  const cursor = store.nextCursor;
  const ticket = store.beginMore();
  if (ticket === null || !cursor) return;
  try {
    const page = await fetchPrayerRequests(cursor);
    usePrayerWallStore.getState().finishMore(ticket, page.items, page.nextCursor);
  } catch (error) {
    usePrayerWallStore.getState().failMore(ticket, prayerErrorMessage(error));
  }
}

async function submitPost(text: string) {
  const store = usePrayerWallStore.getState();
  if (!store.beginPost()) return;
  try {
    const item = await postPrayerRequest(text);
    usePrayerWallStore.getState().finishPost(item);
  } catch (error) {
    usePrayerWallStore.getState().failPost(prayerErrorMessage(error));
  }
}

async function pray(id: string) {
  const store = usePrayerWallStore.getState();
  if (store.busyIds.has(id)) return;
  store.setBusy(id, true);
  try {
    const result = await prayForRequest(id);
    usePrayerWallStore.getState().markPrayed(id, result.prayedCount);
  } catch (error) {
    usePrayerWallStore.getState().setActionError(prayerErrorMessage(error));
  } finally {
    usePrayerWallStore.getState().setBusy(id, false);
  }
}

async function remove(id: string) {
  const store = usePrayerWallStore.getState();
  if (store.busyIds.has(id)) return;
  store.setBusy(id, true);
  try {
    await deletePrayerRequest(id);
    usePrayerWallStore.getState().remove(id);
  } catch (error) {
    usePrayerWallStore.getState().setActionError(prayerErrorMessage(error));
  } finally {
    usePrayerWallStore.getState().setBusy(id, false);
  }
}

/**
 * The prayer wall: write a request, read the others, press "I prayed for this", delete your own.
 * Opened from the wall's interaction action through `prayerWallStore`. Fetched when it opens and
 * on Refresh; there is no timer.
 */
export function PrayerWallModal() {
  const open = usePrayerWallStore((state) => state.open);

  useEffect(() => {
    if (open) void refresh();
  }, [open]);

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) usePrayerWallStore.getState().closeWall();
      }}
      title="Prayer wall"
      description="Share a prayer request and pray for the requests of others."
      size="wide"
    >
      {open && <PrayerWallBody />}
    </Modal>
  );
}

function PrayerWallBody() {
  const items = usePrayerWallStore((state) => state.items);
  const load = usePrayerWallStore((state) => state.load);
  const loadError = usePrayerWallStore((state) => state.loadError);
  const nextCursor = usePrayerWallStore((state) => state.nextCursor);
  const loadingMore = usePrayerWallStore((state) => state.loadingMore);
  const moreError = usePrayerWallStore((state) => state.moreError);
  const actionError = usePrayerWallStore((state) => state.actionError);
  const busyIds = usePrayerWallStore((state) => state.busyIds);
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <div className="flex flex-col gap-5">
      <ComposeBox />

      <div className="flex items-center justify-between gap-3">
        {/* Takes focus when a request is deleted: the card and its buttons go away. */}
        <h3
          ref={headingRef}
          tabIndex={-1}
          className="focus-visible:outline-border-focus font-serif text-lg font-semibold focus-visible:outline-2"
        >
          Requests
        </h3>
        <Button variant="secondary" disabled={load === "loading"} onClick={() => void refresh()}>
          Refresh
        </Button>
      </div>

      {actionError && (
        <p role="alert" className="text-state-error text-sm">
          {actionError}
        </p>
      )}

      {load === "loading" && items.length === 0 && (
        <p className="text-text-muted" role="status">
          {PRAYER_LOADING_TEXT}
        </p>
      )}
      {load === "error" && (
        <p role="alert" className="text-state-error">
          {loadError}
        </p>
      )}
      {load === "ready" && items.length === 0 && (
        <p className="text-text-muted">{PRAYER_EMPTY_TEXT}</p>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <PrayerRequestCard
              key={item.id}
              item={item}
              busy={busyIds.has(item.id)}
              onPray={(id) => void pray(id)}
              onDelete={(id) => {
                headingRef.current?.focus();
                void remove(id);
              }}
            />
          ))}
        </ul>
      )}

      {moreError && (
        <p role="alert" className="text-state-error text-sm">
          {moreError}
        </p>
      )}
      {nextCursor && (
        <div className="flex justify-center">
          <Button variant="secondary" disabled={loadingMore} onClick={() => void loadMore()}>
            {loadingMore ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}

function ComposeBox() {
  const text = usePrayerWallStore((state) => state.text);
  const posting = usePrayerWallStore((state) => state.posting);
  const postError = usePrayerWallStore((state) => state.postError);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const noteId = useId();

  // Focus goes to the compose box when the wall opens.
  useEffect(() => fieldRef.current?.focus(), []);

  const length = prayerTextLength(collapseWhitespace(text));
  const valid = postPrayerRequestSchema.safeParse({ text }).success;
  const remaining = PRAYER_REQUEST_MAX_LENGTH - length;

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid || posting) return;
        void submitPost(text);
      }}
    >
      <label htmlFor={fieldId} className="font-semibold">
        Share a prayer request
      </label>
      {/* text-base (16px) keeps iOS from zooming into the field. */}
      <textarea
        id={fieldId}
        ref={fieldRef}
        value={text}
        rows={3}
        disabled={posting}
        onChange={(event) => usePrayerWallStore.getState().setText(event.target.value)}
        aria-describedby={noteId}
        className="bg-bg-surface-muted text-text-primary placeholder:text-text-muted border-border-default focus-visible:outline-border-focus min-h-24 resize-none rounded-xl border px-4 py-3 font-serif text-base transition-colors focus-visible:outline-2"
      />
      <div className="flex items-start justify-between gap-3">
        <p id={noteId} className="text-text-muted text-sm">
          {PRAYER_NAME_NOTE}
        </p>
        {length >= PRAYER_COUNTER_FROM && (
          <p
            className={`shrink-0 text-sm ${remaining < 0 ? "text-state-error" : "text-text-muted"}`}
            aria-live="polite"
          >
            {remaining} left
          </p>
        )}
      </div>
      {postError && (
        <p role="alert" className="text-state-error text-sm">
          {postError}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={!valid || posting}>
          {posting ? "Posting…" : "Post request"}
        </Button>
      </div>
    </form>
  );
}
