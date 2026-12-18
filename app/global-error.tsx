"use client"

/**
 * R2 (A2-11): last-resort boundary for failures in the root
 * layout itself. It renders its own html and body and shows both
 * languages, because no provider is guaranteed to exist here.
 */
export default function GlobalError({
    reset,
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    return (
        <html lang="en">
            <body
                style={{
                    fontFamily: "system-ui, sans-serif",
                    display: "flex",
                    minHeight: "100vh",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: 0,
                    padding: 24,
                    textAlign: "center",
                }}
            >
                <div>
                    <h1>Something went wrong</h1>
                    <p lang="ar" dir="rtl">حدث خطأ ما</p>
                    <button
                        type="button"
                        onClick={reset}
                        style={{
                            marginTop: 16,
                            padding: "10px 24px",
                            borderRadius: 999,
                            border: "none",
                            background: "#0066FF",
                            color: "#fff",
                            fontWeight: 700,
                            cursor: "pointer",
                        }}
                    >
                        Try again / حاول مرة أخرى
                    </button>
                </div>
            </body>
        </html>
    )
}
