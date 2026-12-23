const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

exports.generateAssessmentQuestions = async ({
  subject,
  topic,
  grade,
  difficulty,
  questionCount,
  questionTypes,
  totalMarks,
  additionalInstructions = "",
}) => {
  const response = await openai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-5-mini",

    instructions: `
You are an experienced educational assessment designer.

Create clear, age-appropriate assessment questions.

Requirements:
- Follow the requested subject, topic, grade, and difficulty.
- Use only the requested question types.
- Return exactly the requested number of questions.
- Assign positive integer marks to every question.
- The sum of all question marks must equal totalMarks.
- For mcq questions, provide exactly four options and a correctAnswer
  that exactly matches one of those options.
- For short questions, provide a correctAnswer, markingGuide,
  and markingCriteria.
- The marks in markingCriteria must sum to the question's marks.
- Use the specified JSON structure only.
- Do not include explanations outside the JSON.
`,

    input: JSON.stringify({
      subject,
      topic,
      grade,
      difficulty,
      questionCount,
      questionTypes,
      totalMarks,
      additionalInstructions,
    }),

    text: {
      format: {
        type: "json_schema",
        name: "generated_assessment",
        strict: true,
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            questions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  type: {
                    type: "string",
                    enum: ["mcq", "short"],
                  },
                  question: { type: "string" },
                  options: {
                    type: "array",
                    items: { type: "string" },
                  },
                  correctAnswer: { type: "string" },
                  marks: { type: "integer" },
                  markingGuide: { type: "string" },
                  markingCriteria: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        criterion: { type: "string" },
                        marks: { type: "integer" },
                      },
                      required: ["criterion", "marks"],
                      additionalProperties: false,
                    },
                  },
                },
                required: [
                  "type",
                  "question",
                  "options",
                  "correctAnswer",
                  "marks",
                  "markingGuide",
                  "markingCriteria",
                ],
                additionalProperties: false,
              },
            },
          },
          required: ["title", "questions"],
          additionalProperties: false,
        },
      },
    },
  });

  return JSON.parse(response.output_text);
};