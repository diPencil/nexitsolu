import Pusher from "pusher"

/**
 * R3 (B2-29): server half of realtime, split from the client
 * half so the server Pusher package and its secret-bearing
 * configuration never enter the client dependency graph.
 * Private channels and authorization: see pusher-client.ts and
 * POST /api/pusher/auth (R-07).
 */
const serverConfigured = Boolean(
    process.env.PUSHER_APP_ID &&
    process.env.PUSHER_KEY &&
    process.env.PUSHER_SECRET &&
    process.env.PUSHER_CLUSTER
)

if (!serverConfigured) {
    console.error(
        "[pusher] PUSHER_APP_ID/PUSHER_KEY/PUSHER_SECRET/PUSHER_CLUSTER incomplete; realtime server disabled."
    )
}

export const pusherServer: Pusher | null = serverConfigured
    ? new Pusher({
          appId: process.env.PUSHER_APP_ID as string,
          key: process.env.PUSHER_KEY as string,
          secret: process.env.PUSHER_SECRET as string,
          cluster: process.env.PUSHER_CLUSTER as string,
          useTLS: true,
      })
    : null
