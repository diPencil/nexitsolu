import PusherClient from "pusher-js"

/**
 * R3 (B2-29): client half of realtime. Only the public key and
 * cluster are read here. Channels carrying user data are private
 * with server authorization (R-07):
 *   private-user-{userId}            owner only
 *   private-conversation-{id}        conversation owner or ADMIN
 *   private-admin-messages           ADMIN only
 */
const clientKey = process.env.NEXT_PUBLIC_PUSHER_KEY
const clientCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER

if (!clientKey || !clientCluster) {
    console.warn(
        "[pusher] NEXT_PUBLIC_PUSHER_KEY/NEXT_PUBLIC_PUSHER_CLUSTER missing; realtime client disabled, polling fallback remains."
    )
}

// Minimal no-op stub so subscribe/bind/unsubscribe call sites keep
// working (polling fallbacks still deliver messages) when realtime
// is not configured.
const disabledClient = {
    subscribe: () => ({ bind: () => undefined, unbind: () => undefined }),
    unsubscribe: () => undefined,
}

export const pusherClient: PusherClient =
    clientKey && clientCluster
        ? new PusherClient(clientKey, {
              cluster: clientCluster,
              authEndpoint: "/api/pusher/auth",
          })
        : (disabledClient as unknown as PusherClient)
