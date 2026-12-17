import Pusher from "pusher";
import PusherClient from "pusher-js";

/**
 * Realtime channels carrying user data are private channels with server
 * authorization (constitution section 3, risk R-07):
 *   private-user-{userId}            owner only
 *   private-conversation-{id}        conversation owner or ADMIN
 *   private-admin-messages           ADMIN only
 * Authorization endpoint: POST /api/pusher/auth.
 *
 * No placeholder credential fallbacks: missing env config disables
 * realtime with a clear log instead of silently using fake credentials.
 */

const serverConfigured = Boolean(
    process.env.PUSHER_APP_ID &&
    process.env.PUSHER_KEY &&
    process.env.PUSHER_SECRET &&
    process.env.PUSHER_CLUSTER
);

if (!serverConfigured && typeof window === "undefined") {
    console.error(
        "[pusher] PUSHER_APP_ID/PUSHER_KEY/PUSHER_SECRET/PUSHER_CLUSTER incomplete; realtime server disabled."
    );
}

export const pusherServer: Pusher | null = serverConfigured
    ? new Pusher({
          appId: process.env.PUSHER_APP_ID as string,
          key: process.env.PUSHER_KEY as string,
          secret: process.env.PUSHER_SECRET as string,
          cluster: process.env.PUSHER_CLUSTER as string,
          useTLS: true,
      })
    : null;

const clientKey = process.env.NEXT_PUBLIC_PUSHER_KEY;
const clientCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

if (!clientKey || !clientCluster) {
    console.warn(
        "[pusher] NEXT_PUBLIC_PUSHER_KEY/NEXT_PUBLIC_PUSHER_CLUSTER missing; realtime client disabled, polling fallback remains."
    );
}

// Minimal no-op stub so subscribe/bind/unsubscribe call sites keep working
// (polling fallbacks in the UI still deliver messages) when realtime is
// not configured.
const disabledClient = {
    subscribe: () => ({ bind: () => undefined, unbind: () => undefined }),
    unsubscribe: () => undefined,
};

export const pusherClient: PusherClient =
    clientKey && clientCluster
        ? new PusherClient(clientKey, {
              cluster: clientCluster,
              authEndpoint: "/api/pusher/auth",
          })
        : (disabledClient as unknown as PusherClient);
