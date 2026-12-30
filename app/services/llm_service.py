
from openai import OpenAI, OpenAIError

from app.config import settings
from app.schemas.content import (
    ContentGenerationRequest,
    GeneratedPost
)


class LLMService:

    def __init__(self):

        if not settings.OPENAI_API_KEY:
            raise ValueError(
                "OPENAI_API_KEY is missing. "
                "Configure it in your .env file."
            )

        self.client = OpenAI(
            api_key=settings.OPENAI_API_KEY,
            timeout=settings.AI_REQUEST_TIMEOUT_SECONDS,
            max_retries=1,
        )

        self.model = settings.OPENAI_MODEL

    def generate_instagram_content(
        self,
        request: ContentGenerationRequest
    ) -> GeneratedPost:

        system_prompt = """
        You are an expert Instagram technology content strategist.

        Your responsibility is to create high-quality educational
        Instagram carousel content.

        CONTENT RULES:

        1. Focus on technology, Python, AI, GenAI,
           backend development and programming.

        2. Explain concepts accurately.

        3. Use simple language suitable for the specified audience.

        4. Create engaging and informative carousel slides.

        5. Each slide must contain one main idea.

        6. Avoid unnecessary technical jargon.

        7. Never invent statistics, research findings,
           quotations or news events.

        8. Do not repeat the same information across slides.

        9. Write natural Instagram captions.

        10. Generate relevant hashtags.

        11. Return content matching the requested structure.
        """

        user_prompt = f"""
        Create an Instagram carousel post.

        NICHE: {request.niche}

        TOPIC: {request.topic or "Choose a useful trending evergreen topic"}

        TARGET AUDIENCE: {request.audience}

        POST TYPE: {request.post_type}

        NUMBER OF SLIDES: {request.slide_count}

        LANGUAGE: {request.language}

        TONE: {request.tone}

        REQUIREMENTS:

        - Create a compelling title.
        - Write an interesting opening hook.
        - Generate exactly {request.slide_count} slides.
        - Give each slide a heading.
        - Keep slide content concise and educational.
        - Give each slide a visual design instruction.
        - Write an engaging Instagram caption.
        - Generate 8 to 12 relevant hashtags.
        - Include a clear call to action.
        - Suggest a consistent image style.

        The first slide should attract attention.
        The final slide should encourage engagement.
        """

        try:

            response = self.client.responses.parse(
                model=self.model,
                input=[
                    {
                        "role": "system",
                        "content": system_prompt
                    },
                    {
                        "role": "user",
                        "content": user_prompt
                    }
                ],
                text_format=GeneratedPost
            )

            if response.status != "completed":
                raise RuntimeError(
                    f"AI response was not completed: "
                    f"{response.status}"
                )

            generated_content = response.output_parsed

            if generated_content is None:
                raise RuntimeError(
                    "The AI did not return structured content."
                )

            return generated_content

        except OpenAIError as error:

            raise RuntimeError(
                f"OpenAI API request failed: {error}"
            ) from error
