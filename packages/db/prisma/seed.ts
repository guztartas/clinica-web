import { PrismaClient, AppointmentStatus, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { addMinutes, addDays } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';

const prisma = new PrismaClient();

const makeCpf = (seed: string) => {
  const digits = seed.replace(/\D/g, '').padStart(9, '0').slice(0, 9);
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  let check = (sum * 10) % 11;
  if (check === 10) check = 0;
  const first = `${digits}${check}`;

  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(first[i]) * (11 - i);
  }
  check = (sum * 10) % 11;
  if (check === 10) check = 0;
  return `${first}${check}`;
};

async function main() {
  const clinic = await prisma.clinic.upsert({
    where: { slug: 'demo' },
    update: {
      name: 'Demo Clinic',
      timezone: 'America/Sao_Paulo',
    },
    create: {
      name: 'Demo Clinic',
      slug: 'demo',
      timezone: 'America/Sao_Paulo',
    },
  });

  const passwordHash = await bcrypt.hash('admin123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@demo.com' },
    update: {
      clinicId: clinic.id,
      name: 'Admin Demo',
      role: Role.ADMIN,
      passwordHash,
    },
    create: {
      clinicId: clinic.id,
      name: 'Admin Demo',
      email: 'admin@demo.com',
      role: Role.ADMIN,
      passwordHash,
    },
  });

  await prisma.professional.createMany({
    data: [
      {
        clinicId: clinic.id,
        name: 'Dr. Camila Rocha',
        email: 'camila@demo.com',
        phone: '+5511990001111',
      },
      {
        clinicId: clinic.id,
        name: 'Dr. Pedro Araújo',
        email: 'pedro@demo.com',
        phone: '+5511990002222',
      },
    ],
    skipDuplicates: true,
  });

  const createdProfessionals = await prisma.professional.findMany({
    where: { clinicId: clinic.id, deletedAt: null },
  });

  const servicesData = [
    { name: 'Consulta Inicial', durationMinutes: 30, priceCents: 15000 },
    { name: 'Limpeza', durationMinutes: 45, priceCents: 20000 },
    { name: 'Retorno', durationMinutes: 20, priceCents: 8000 },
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

  for (const professional of createdProfessionals) {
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

  const workingHours = [] as {
    clinicId: string;
    weekday: number;
    startTime: string;
    endTime: string;
  }[];

  for (let weekday = 1; weekday <= 5; weekday += 1) {
    workingHours.push({
      clinicId: clinic.id,
      weekday,
      startTime: '09:00',
      endTime: '18:00',
    });
  }

  await prisma.workingHours.deleteMany({
    where: { clinicId: clinic.id, professionalId: null },
  });
  await prisma.workingHours.createMany({ data: workingHours });

  await prisma.patient.createMany({
    data: [
      {
        clinicId: clinic.id,
        name: 'Maria Silva',
        phone: '+5511991001001',
        email: 'maria@demo.com',
        document: makeCpf('123456789'),
        notes: 'Prefere atendimento pela tarde.',
      },
      {
        clinicId: clinic.id,
        name: 'João Santos',
        phone: '+5511991002002',
        email: 'joao@demo.com',
        document: makeCpf('987654321'),
      },
      {
        clinicId: clinic.id,
        name: 'Ana Pereira',
        phone: '+5511991003003',
        email: 'ana@demo.com',
        document: makeCpf('456789123'),
      },
    ],
    skipDuplicates: true,
  });

  const createdPatients = await prisma.patient.findMany({
    where: { clinicId: clinic.id, deletedAt: null },
  });

  await prisma.patientConsent.deleteMany({ where: { clinicId: clinic.id } });
  await prisma.patientConsent.createMany({
    data: createdPatients.map((patient) => ({
      clinicId: clinic.id,
      patientId: patient.id,
      whatsappOptIn: true,
    })),
  });

  const tz = clinic.timezone;
  const now = new Date();

  const appointmentTemplates = [
    {
      patient: createdPatients[0],
      professional: createdProfessionals[0],
      service: services[0],
      startLocal: addDays(now, 1),
      status: AppointmentStatus.CONFIRMED,
    },
    {
      patient: createdPatients[1],
      professional: createdProfessionals[1],
      service: services[1],
      startLocal: addDays(now, -1),
      status: AppointmentStatus.CANCELED,
    },
    {
      patient: createdPatients[2],
      professional: createdProfessionals[0],
      service: services[2],
      startLocal: addDays(now, 2),
      status: AppointmentStatus.CONFIRMED,
    },
  ];

  await prisma.reminderLog.deleteMany({ where: { clinicId: clinic.id } });
  await prisma.followUp.deleteMany({ where: { clinicId: clinic.id } });
  await prisma.appointment.deleteMany({ where: { clinicId: clinic.id } });

  for (const appt of appointmentTemplates) {
    const startAtUtc = fromZonedTime(appt.startLocal, tz);
    const endAtUtc = addMinutes(startAtUtc, appt.service.durationMinutes);
    await prisma.appointment.create({
      data: {
        clinicId: clinic.id,
        patientId: appt.patient.id,
        professionalId: appt.professional.id,
        serviceId: appt.service.id,
        startAtUtc,
        endAtUtc,
        status: appt.status,
        notes: 'Agendamento demo',
      },
    });
  }

  await prisma.reminderSettings.upsert({
    where: { clinicId: clinic.id },
    update: {
      enabledWhatsapp: true,
      enabledEmail: false,
      templateH24:
        'Oi {{patientName}}! Lembrete: sua consulta na {{clinicName}} é em {{dateLocal}} às {{timeLocal}} com {{professionalName}}. Gerencie: {{manageUrl}}',
      templateH6:
        'Até logo {{patientName}}! Sua consulta na {{clinicName}} com {{professionalName}} acontece hoje às {{timeLocal}}. Gerencie: {{manageUrl}}',
      requireOptIn: true,
    },
    create: {
      clinicId: clinic.id,
      enabledWhatsapp: true,
      enabledEmail: false,
      templateH24:
        'Oi {{patientName}}! Lembrete: sua consulta na {{clinicName}} é em {{dateLocal}} às {{timeLocal}} com {{professionalName}}. Gerencie: {{manageUrl}}',
      templateH6:
        'Até logo {{patientName}}! Sua consulta na {{clinicName}} com {{professionalName}} acontece hoje às {{timeLocal}}. Gerencie: {{manageUrl}}',
      requireOptIn: true,
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
