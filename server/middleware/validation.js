import { body, validationResult } from "express-validator";

const configuredMax = Number.parseInt(process.env.MAX_INPUT_LENGTH ?? "2000", 10);
export const maxInputLength =
  Number.isFinite(configuredMax) && configuredMax > 0 ? configuredMax : 2000;

export const validateChatRequest = [
  body("message")
    .isString()
    .withMessage("Message must be text.")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Please enter a message.")
    .bail()
    .isLength({ max: maxInputLength })
    .withMessage(`Message must be ${maxInputLength} characters or fewer.`),
  body("history")
    .optional()
    .isArray()
    .withMessage("Conversation history must be a list.")
    .bail()
    .custom((history) =>
      history.every(
        (item) =>
          item &&
          typeof item === "object" &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string" &&
          item.content.length <= maxInputLength
      )
    )
    .withMessage("Conversation history contains an invalid message."),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const firstError = errors.array({ onlyFirstError: true })[0];
      return res.status(400).json({
        success: false,
        error: firstError.msg
      });
    }
    return next();
  }
];
