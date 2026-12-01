import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const categoriaEnum = pgEnum('categoria_ticket', [
  'PROYECTOR',
  'INTERNET',
  'AUDIO',
  'PC',
  'OTRO',
]);

export const estadoEnum = pgEnum('estado_ticket', [
  'ABIERTO',
  'EN_PROCESO',
  'CERRADO',
]);

export const prioridadEnum = pgEnum('prioridad_ticket', [
  'BAJA',
  'MEDIA',
  'ALTA',
]);

export const remitenteEnum = pgEnum('remitente_mensaje', [
  'PROFESOR',
  'SISTEMA',
  'TECNICO',
]);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const salas = pgTable('salas', {
  id: serial('id').primaryKey(),
  codigo: text('codigo').notNull().unique(),
  edificio: text('edificio').notNull(),
  piso: integer('piso').notNull(),
  tieneProyector: boolean('tiene_proyector').default(false).notNull(),
  tienePC: boolean('tiene_pc').default(false).notNull(),
  activa: boolean('activa').default(true).notNull(),
});

export const profesores = pgTable('profesores', {
  id: serial('id').primaryKey(),
  nombre: text('nombre').notNull(),
  email: text('email').notNull().unique(),
  carrera: text('carrera').notNull(),
});

export const tickets = pgTable('tickets', {
  id: serial('id').primaryKey(),
  folio: text('folio').notNull().unique(),
  salaId: integer('sala_id')
    .references(() => salas.id)
    .notNull(),
  profesorId: integer('profesor_id')
    .references(() => profesores.id)
    .notNull(),
  carrera: text('carrera').notNull(),
  descripcion: text('descripcion').notNull(),
  categoria: categoriaEnum('categoria').notNull(),
  estado: estadoEnum('estado').default('ABIERTO').notNull(),
  prioridad: prioridadEnum('prioridad').default('MEDIA').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  takenAt: timestamp('taken_at'),
  closedAt: timestamp('closed_at'),
  tecnicoAsignado: text('tecnico_asignado'),
});

export const mensajes = pgTable('mensajes', {
  id: serial('id').primaryKey(),
  ticketId: integer('ticket_id')
    .references(() => tickets.id, { onDelete: 'cascade' })
    .notNull(),
  remitente: remitenteEnum('remitente').notNull(),
  texto: text('texto').notNull(),
  whatsappMessageId: text('whatsapp_message_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const salasRelations = relations(salas, ({ many }) => ({
  tickets: many(tickets),
}));

export const profesoresRelations = relations(profesores, ({ many }) => ({
  tickets: many(tickets),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  sala: one(salas, {
    fields: [tickets.salaId],
    references: [salas.id],
  }),
  profesor: one(profesores, {
    fields: [tickets.profesorId],
    references: [profesores.id],
  }),
  mensajes: many(mensajes),
}));

export const mensajesRelations = relations(mensajes, ({ one }) => ({
  ticket: one(tickets, {
    fields: [mensajes.ticketId],
    references: [tickets.id],
  }),
}));

export type CategoriaTicket = (typeof categoriaEnum.enumValues)[number];
export type EstadoTicket = (typeof estadoEnum.enumValues)[number];
export type PrioridadTicket = (typeof prioridadEnum.enumValues)[number];
export type RemitenteMensaje = (typeof remitenteEnum.enumValues)[number];
