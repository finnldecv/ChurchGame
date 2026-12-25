import { createReportService } from "./reportService";
import { createPrismaReportStore } from "./reportStore";
import { users } from "./users";

/** The app-wide report service, writing to PostgreSQL. Tests give a room their own. */
export const reports = createReportService({
  store: createPrismaReportStore(),
  ensureUser: users.ensureUser,
});
