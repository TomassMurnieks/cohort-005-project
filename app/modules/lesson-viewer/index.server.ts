/**
 * Reads and writes behind the lesson page: the course and its curriculum,
 * the learner's progress and watch position, the lesson's Discussion, and
 * quiz grading.
 */
export {
  calculateWatchProgress,
  getBestAttempt,
  getCommentById,
  getCourseWithDetails,
  getLastWatchPosition,
  getLessonById,
  getLessonProgress,
  getLessonProgressForCourse,
  getLessonThread,
  getModuleById,
  getQuizByLessonId,
  getQuizWithQuestions,
  getUserById,
  markLessonComplete,
  markLessonInProgress,
} from "./lib/queries.server";
export { computeResult } from "./lib/quiz.server";
export { renderThread } from "./lib/thread.server";
