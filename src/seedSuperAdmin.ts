import { UserRole } from "@prisma/client";
import config from "./app/config";
import prisma from "./app/config/prisma";
import hashPassword from "./app/utils/hashPassword";
import comparePassword from "./app/utils/comparePassword";

export const seedSuperAdmin = async (): Promise<void> => {
  try {
    const { email, password, name } = config.super_admin;

    if (!email || !password) {
      throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
    }

    const hashedPassword = await hashPassword(password);

    // Step 1: Find the existing super admin (by role)
    const existingSuperAdmin = await prisma.user.findFirst({
      where: { role: UserRole.SUPER_ADMIN},
    });

    if (!existingSuperAdmin) {
      // This should rarely happen, but just in case create one
      await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          name,
          role: UserRole.SUPER_ADMIN,
          isVerified: true,
          isActive: true,
          isDeleted: false,
        },
      });
      console.log(`✅ Super Admin created: ${email}`);
      return;
    }

    // Step 2: Prepare updates
    const updates: any = {};
    let hasChanges = false;

    // Always update email to match .env
    if (existingSuperAdmin.email !== email) {
      updates.email = email;
      hasChanges = true;
    }

    // Always update name to match .env
    if (existingSuperAdmin.name !== name) {
      updates.name = name;
      hasChanges = true;
    }

    // Always verify password matches .env
    const passwordMatch = await comparePassword(
      password,
      existingSuperAdmin.password
    );
    if (!passwordMatch) {
      updates.password = hashedPassword;
      hasChanges = true;
    }

    // Always ensure these flags are set correctly
    if (!existingSuperAdmin.isVerified) {
      updates.isVerified = true;
      hasChanges = true;
    }

    if (!existingSuperAdmin.isActive) {
      updates.isActive = true;
      hasChanges = true;
    }

    if (existingSuperAdmin.isDeleted) {
      updates.isDeleted = false;
      hasChanges = true;
    }

    // Step 3: Apply updates if needed
    if (hasChanges) {
      await prisma.user.update({
        where: { id: existingSuperAdmin.id },
        data: {
          ...updates,
          updatedAt: new Date(),
        },
      });
      console.log(`✅ Super Admin updated: ${email}`);

      // Show what changed if email was different
      if (existingSuperAdmin.email !== email) {
        console.log(`   Previous email: ${existingSuperAdmin.email}`);
      }
    } else {
      console.log(`✅ Super Admin already up-to-date: ${email}`);
    }
  } catch (error: any) {
    console.error("❌ Admin seeding failed:", error.message);

    // Fallback: Use raw MongoDB operation if Prisma fails
    if (error.code === "P2023" || error.code === "P2025") {
      console.log("🔧 Attempting fallback update...");
      try {
        const now = new Date();
        await prisma.$runCommandRaw({
          update: "users",
          updates: [
            {
              q: { role: UserRole.SUPER_ADMIN },
              u: {
                $set: {
                  email: config.super_admin.email,
                  name: config.super_admin.name,
                  password: await hashPassword(config.super_admin.password),
                  role: UserRole.SUPER_ADMIN,
                  isVerified: true,
                  isActive: true,
                  isDeleted: false,
                  updatedAt: { $date: now.toISOString() },
                },
              },
              multi: false,
            },
          ],
        });
        console.log(
          `✅ Super Admin updated via fallback: ${config.super_admin.email}`
        );
      } catch (fallbackError: any) {
        console.error("❌ Fallback also failed:", fallbackError.message);
        throw fallbackError;
      }
    } else {
      throw error;
    }
  }
};