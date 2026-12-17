import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Order tracking is not public: sequential order numbers are
        // enumerable and orders carry name/phone/address/payment data
        // (risk R-09). A session is required and only the owner or an
        // ADMIN may read the order; everyone else gets 404.
        const session = await getServerSession(authOptions);
        const sessionUserId = (session?.user as any)?.id as string | undefined;
        const sessionRole = (session?.user as any)?.role as string | undefined;
        if (!session || !sessionUserId) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const { id: orderId } = await params;

        // Try exact match first
        let order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                items: {
                    include: {
                        product: true,
                    },
                },
            },
        });

        // If not found and it looks like a short code (6 chars), try searching by suffix
        if (!order && orderId.length === 6) {
            try {
                order = await prisma.order.findFirst({
                    where: {
                        id: {
                            endsWith: orderId.toLowerCase()
                        }
                    },
                    include: {
                        items: {
                            include: {
                                product: true,
                            },
                        },
                    },
                });
            } catch (e) {
                console.error("Suffix search failed", e);
            }
        }

        // Also try searching by orderNumber (case-insensitive)
        if (!order) {
            try {
                order = await prisma.order.findFirst({
                    where: { 
                        orderNumber: {
                            equals: orderId,
                        }
                    },
                    include: {
                        items: {
                            include: {
                                product: true,
                            },
                        },
                    },
                });
                
                // If still not found, try case-insensitive manual search if it's NEX-
                if (!order && orderId.toUpperCase().startsWith('NEX-')) {
                    order = await prisma.order.findFirst({
                        where: {
                            orderNumber: {
                                equals: orderId.toUpperCase()
                            }
                        },
                        include: {
                            items: {
                                include: {
                                    product: true,
                                },
                            },
                        },
                    });
                }
            } catch (e) {
                console.error("OrderNumber search failed", e);
            }
        }

        if (!order || (sessionRole !== "ADMIN" && order.userId !== sessionUserId)) {
            return new NextResponse("Order not found", { status: 404 });
        }

        return NextResponse.json(order);
    } catch (error) {
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
