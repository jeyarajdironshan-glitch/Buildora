import { relations } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type JsonObject = { [key: string]: Json | undefined };

export const appRoleEnum = pgEnum("app_role", ["admin", "customer", "company"]);

export const profiles = pgTable(
  "profiles",
  {
    id: text("id").primaryKey(),
    app_id: text("app_id"),
    email: text("email"),
    password_hash: text("password_hash"),
    full_name: text("full_name"),
    phone: text("phone"),
    company_name: text("company_name"),
    registration_number: text("registration_number"),
    district: text("district"),
    service_districts: text("service_districts").array(),
    bio: text("bio"),
    language: text("language"),
    verification_doc: text("verification_doc"),
    verification_status: text("verification_status").notNull().default("none"),
    verified: boolean("verified").notNull().default(false),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("profiles_app_id_idx").on(table.app_id), index("profiles_email_idx").on(table.email)],
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    user_id: text("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: appRoleEnum("role").notNull(),
  },
  (table) => [uniqueIndex("user_roles_user_id_role_idx").on(table.user_id, table.role)],
);

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  owner_id: text("owner_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  name: text("name").notNull().default("New Home"),
  status: text("status").notNull().default("draft"),
  land: jsonb("land").$type<JsonObject>().notNull().default({}),
  requirements: jsonb("requirements").$type<JsonObject>().notNull().default({}),
  finishes: jsonb("finishes").$type<JsonObject>().notNull().default({}),
  plans: jsonb("plans").$type<Json[]>().notNull().default([]),
  selected_plan: integer("selected_plan").default(0),
  estimate: jsonb("estimate").$type<JsonObject | null>(),
  files: text("files").array().notNull().default([]),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const quotations = pgTable("quotations", {
  id: uuid("id").defaultRandom().primaryKey(),
  project_id: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  company_id: text("company_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  amount: doublePrecision("amount").notNull(),
  duration_months: integer("duration_months"),
  notes: text("notes"),
  status: text("status").notNull().default("submitted"),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documents = pgTable("documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  path: text("path").notNull().unique(),
  owner_id: text("owner_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  file_name: text("file_name").notNull(),
  content_type: text("content_type").notNull(),
  size_bytes: integer("size_bytes").notNull(),
  data_base64: text("data_base64").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profilesRelations = relations(profiles, ({ many }) => ({
  roles: many(userRoles),
  projects: many(projects),
  quotations: many(quotations),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(profiles, {
    fields: [projects.owner_id],
    references: [profiles.id],
  }),
  quotations: many(quotations),
}));

export const quotationsRelations = relations(quotations, ({ one }) => ({
  project: one(projects, {
    fields: [quotations.project_id],
    references: [projects.id],
  }),
  company: one(profiles, {
    fields: [quotations.company_id],
    references: [profiles.id],
  }),
}));
