import { Router } from "express";

import { addComment, deleteComment, getVideoComment, updateComment } from "../controllers/comment.controllers.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router()
router.use(verifyJWT)

router.route("/:videoId").get(getVideoComment).post(addComment)
router.route("/:commentId").delete(deleteComment).patch(updateComment)



export default router