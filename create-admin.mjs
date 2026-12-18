// R3 (B2-22): creates the first admin in the real MariaDB
// database (the old version wrote to a local SQLite file the
// site never reads). Usage, with values in your shell only:
//   DATABASE_URL=mysql://... ADMIN_EMAIL=... ADMIN_PASSWORD=... node create-admin.mjs
// An existing account with that email is left untouched.
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import bcrypt from 'bcryptjs';

const databaseUrl = process.env.DATABASE_URL || '';
if (!databaseUrl.startsWith('mysql://')) {
    console.error('DATABASE_URL must be a mysql:// MariaDB connection string.');
    process.exit(1);
}
const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const plainPassword = process.env.ADMIN_PASSWORD || '';
if (!email || plainPassword.length < 8) {
    console.error('ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) are required.');
    process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });

async function main() {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
        console.log('Account already exists, left untouched:', existing.email);
        return;
    }
    const user = await prisma.user.create({
        data: {
            email,
            name: 'Admin',
            username: process.env.ADMIN_USERNAME || 'admin',
            password: await bcrypt.hash(plainPassword, 10),
            role: 'ADMIN',
            status: 'ACTIVE',
        },
    });
    console.log('Admin user created:', user.email);
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
