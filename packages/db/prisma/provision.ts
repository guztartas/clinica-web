import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';

const prisma = new PrismaClient();

type Options = {
  clinicName?: string;
  clinicSlug?: string;
  timezone?: string;
  adminName?: string;
  adminEmail?: string;
  adminPassword?: string;
  withDemo?: boolean;
};

const defaultTemplates = {
  templateH24:
    'Oi {{patientName}}! Lembrete: sua consulta na {{clinicName}} é em {{dateLocal}} às {{timeLocal}} com {{professionalName}}. Gerencie: {{manageUrl}}',
  templateH6:
    'Até logo {{patientName}}! Sua consulta na {{clinicName}} com {{professionalName}} acontece hoje às {{timeLocal}}. Gerencie: {{manageUrl}}',
};

function parseArgs(argv: string[]): Options {
  const options: Options = {};
  const optionKeys = new Set<keyof Options>([
    'clinicName',
    'clinicSlug',
    'timezone',
    'adminName',
    'adminEmail',
    'adminPassword',
    'withDemo',
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2) as keyof Options;
    if (!optionKeys.has(key)) continue;
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      options[key] = next as Options[keyof Options];
      i += 1;
    } else {
      options[key] = true as Options[keyof Options];
    }
  }
  return options;
}

function usage() {
  console.log(`
Provision a clinic + admin user.

Usage:
  pnpm provision --clinic-name "Clinic Name" --clinic-slug "clinic" --timezone "America/Sao_Paulo" \\
    --admin-email "admin@clinic.com" --admin-name "Admin" --admin-password "strongpass"

Optional:
  --with-demo (create demo services/professionals)

You can also use env vars:
  CLINIC_NAME, CLINIC_SLUG, CLINIC_TIMEZONE,
  ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  const clinicName = args.clinicName || process.env.CLINIC_NAME;
  const clinicSlug = args.clinicSlug || process.env.CLINIC_SLUG;
  const timezone = args.timezone || process.env.CLINIC_TIMEZONE;
  const adminName = args.adminName || process.env.ADMIN_NAME || 'Admin';
  const adminEmail = args.adminEmail || process.env.ADMIN_EMAIL;
  const adminPassword = args.adminPassword || process.env.ADMIN_PASSWORD;
  const withDemo = Boolean(args.withDemo);

  if (!clinicName || !clinicSlug || !timezone || !adminEmail) {
    usage();
    process.exit(1);
  }

  const generatedPassword = adminPassword || randomBytes(12).toString('hex');
  const passwordHash = await bcrypt.hash(generatedPassword, 10);

  const clinic = await prisma.clinic.upsert({
    where: { slug: clinicSlug },
    update: { name: clinicName, timezone },
    create: { name: clinicName, slug: clinicSlug, timezone },
  });

  const existingUser = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existingUser && existingUser.clinicId !== clinic.id) {
    throw new Error('Admin email already belongs to another clinic.');
  }

  if (existingUser) {
    await prisma.user.update({
      where: { email: adminEmail },
      data: {
        clinicId: clinic.id,
        name: adminName,
        role: Role.ADMIN,
        passwordHash: adminPassword ? passwordHash : existingUser.passwordHash,
      },
    });
  } else {
    await prisma.user.create({
      data: {
        clinicId: clinic.id,
        name: adminName,
        email: adminEmail,
        role: Role.ADMIN,
        passwordHash,
      },
    });
  }

  const reminderSettings = await prisma.reminderSettings.findUnique({
    where: { clinicId: clinic.id },
  });

  if (!reminderSettings) {
    await prisma.reminderSettings.create({
      data: {
        clinicId: clinic.id,
        enabledWhatsapp: true,
        enabledEmail: false,
        requireOptIn: true,
        ...defaultTemplates,
      },
    });
  }

  const defaultHoursCount = await prisma.workingHours.count({
    where: { clinicId: clinic.id, professionalId: null },
  });

  if (defaultHoursCount === 0) {
    const hours = [] as {
      clinicId: string;
      weekday: number;
      startTime: string;
      endTime: string;
    }[];
    for (let weekday = 1; weekday <= 5; weekday += 1) {
      hours.push({
        clinicId: clinic.id,
        weekday,
        startTime: '09:00',
        endTime: '18:00',
      });
    }
    await prisma.workingHours.createMany({ data: hours });
  }

  if (withDemo) {
    const professionalsData = [
      {
        clinicId: clinic.id,
        name: 'Dr. Demo 1',
        email: 'demo1@clinic.com',
        phone: '+5511990001001',
      },
      {
        clinicId: clinic.id,
        name: 'Dr. Demo 2',
        email: 'demo2@clinic.com',
        phone: '+5511990001002',
      },
    ];

    await prisma.professional.createMany({
      data: professionalsData,
      skipDuplicates: true,
    });

    const servicesData = [
      { name: 'Consulta', durationMinutes: 30, priceCents: 15000 },
      { name: 'Retorno', durationMinutes: 20, priceCents: 8000 },
      { name: 'Procedimento', durationMinutes: 45, priceCents: 25000 },
    ];

    const services = [] as { id: string; name: string; durationMinutes: number }[];
    for (const service of servicesData) {
      const created = await prisma.service.upsert({
        where: {
          clinicId_name: {
            clinicId: clinic.id,
            name: service.name,
          },
        },
        update: {
          durationMinutes: service.durationMinutes,
          priceCents: service.priceCents,
        },
        create: {
          clinicId: clinic.id,
          name: service.name,
          durationMinutes: service.durationMinutes,
          priceCents: service.priceCents,
        },
      });
      services.push(created);
    }

    const professionals = await prisma.professional.findMany({
      where: { clinicId: clinic.id, deletedAt: null },
    });

    for (const professional of professionals) {
      for (const service of services) {
        await prisma.professionalService.upsert({
          where: {
            professionalId_serviceId: {
              professionalId: professional.id,
              serviceId: service.id,
            },
          },
          update: {},
          create: {
            professionalId: professional.id,
            serviceId: service.id,
          },
        });
      }
    }
  }

  console.log('Clinic provisioned successfully.');
  console.log(`Clinic slug: ${clinic.slug}`);
  console.log(`Admin email: ${adminEmail}`);
  if (!adminPassword) {
    console.log(`Admin password: ${generatedPassword}`);
  } else {
    console.log('Admin password: (provided)');
  }
}

main()
  .catch((error) => {
    console.error('Provision failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
