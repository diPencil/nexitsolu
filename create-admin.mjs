import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, 'prisma', 'dev.db').replace(/\\/g, '/');

console.log('DB Path:', `file:${dbPath}`);

const adapter = new PrismaLibSql({ url: `file:${dbPath}` });
const prisma = new PrismaClient({ adapter });

async function main() {
    const plainPassword = process.env.ADMIN_PASSWORD;
    if (!plainPassword) {
        console.error('ADMIN_PASSWORD environment variable is required. Refusing to create an admin with a default password.');
        process.exit(1);
    }
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const user = await prisma.user.upsert({
        where: { email: process.env.ADMIN_EMAIL || 'admin@nexitsolu.com' },
        update: {},
        create: {
            email: process.env.ADMIN_EMAIL || 'admin@nexitsolu.com',
            name: 'Admin',
            password: hashedPassword,
            role: 'ADMIN',
        },
    });
    console.log('Admin user created/verified:', user.email);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
