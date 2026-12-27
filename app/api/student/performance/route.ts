import { route } from "@/lib/api";
import { finalizeExpired } from "@/lib/grading";
import { topicPerformance } from "@/lib/stats";
import { studentAssessments } from "@/lib/student";

// GET /api/student/performance  topic-wise performance and attempt history
export const GET = route(["student"], async ({ user }) => {
  await finalizeExpired();
  const topics = await topicPerformance({ studentId: user.id, releasedOnly: true });
  const history = (await studentAssessments(user.id)).filter((a) => a.attemptStatus === "submitted");
  return { topics, history };
});
