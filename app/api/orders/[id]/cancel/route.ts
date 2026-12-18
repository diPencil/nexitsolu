import { NextResponse } from "next/server";
import { requireUser } from "@/lib/shared/require-user";
import { cancelOwnUnpaidOrder } from "@/lib/shared/order-stock";
import { logBusinessActivity, sessionUser } from "@/lib/activity/log-business-activity";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * R0 (B2-05): a customer may cancel their own unpaid PENDING
 * order; the reserved stock is restored exactly once. Paid orders
 * and orders already being processed are refused here and stay an
 * admin or support decision, so collected money is never silently
 * un-collected by a self-service cancel.
 */
export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const limited = rateLimitGuard(
            req,
            "order-cancel",
            RATE_LIMITS.orderCancel.limit,
            RATE_LIMITS.orderCancel.windowMs,
            auth.user.id
        );
        if (limited) return limited;
        const { id } = await params;
        if (!id || id.length > 100) {
            return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }
        const result = await cancelOwnUnpaidOrder(auth.user.id, id);
        if (!result.ok) {
            if (result.reason === "not-found") {
                return NextResponse.json(
                    { error: "Order not found" },
                    { status: 404 }
                );
            }
            if (result.reason === "paid") {
                return NextResponse.json(
                    {
                        error: "This order has a recorded payment and cannot be cancelled here. Please contact support.",
                        errorAr: "هذا الطلب له دفعة مسجلة ولا يمكن إلغاؤه من هنا. يرجى التواصل مع الدعم.",
                    },
                    { status: 409 }
                );
            }
            return NextResponse.json(
                {
                    error: "This order can no longer be cancelled. Please contact support.",
                    errorAr: "لم يعد من الممكن إلغاء هذا الطلب. يرجى التواصل مع الدعم.",
                },
                { status: 409 }
            );
        }
        await logBusinessActivity(sessionUser(auth.session), {
            action: "ORDER_CANCEL_CUSTOMER",
            summary: `Customer cancelled unpaid order ${result.orderNumber ?? result.orderId}`,
            resourceType: "Order",
            resourceId: result.orderId,
            req,
        });
        return NextResponse.json({
            ok: true,
            id: result.orderId,
            orderNumber: result.orderNumber,
            status: "CANCELLED",
        });
    } catch (error) {
        console.error("Customer order cancel error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
