import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        // Validate API key exists
        if (!process.env.NVIDIA_API_KEY) {
            console.error('NVIDIA_API_KEY is missing from environment');
            return NextResponse.json(
                {
                    error: 'Nvidia API key not configured',
                    details: 'NVIDIA_API_KEY environment variable is not set'
                },
                { status: 500 }
            );
        }

        // Dynamic import to avoid build-time credential check
        const { default: OpenAI } = await import('openai');

        const openai = new OpenAI({
            apiKey: process.env.NVIDIA_API_KEY,
            baseURL: 'https://integrate.api.nvidia.com/v1',
        });

        const { message, history, image } = await request.json();

        if (!message) {
            return NextResponse.json(
                { error: 'Message is required' },
                { status: 400 }
            );
        }

        console.log('Chat request received:', {
            messageLength: message.length,
            historyLength: history?.length || 0,
            hasImage: !!image
        });

        // Format chat history for OpenAI
        const messages: any[] = (history || []).map((msg: any) => ({
            role: msg.role === 'assistant' ? 'assistant' : 'user',
            content: msg.content
        }));

        // Add system instructions to the latest message if history is empty
        const systemPrompt = `You are a helpful assistant for WorkBridge, a platform connecting workers and employers in India. 
You help users find jobs, hire workers, and navigate the platform. 
You can communicate in English and 10 Indian languages: Hindi, Bengali, Gujarati, Marathi, Punjabi, Tamil, Telugu, Malayalam, and Kannada.
Always be friendly, concise, and helpful.`;

        // Construct the new user message
        let newUserMessageContent: any = [{ type: 'text', text: message }];

        // If there's an image, add it to the content array
        if (image) {
            newUserMessageContent.push({
                type: 'image_url',
                image_url: {
                    url: image
                }
            });
        }

        // If history is empty, prepend system prompt to the user text
        if (messages.length === 0) {
            newUserMessageContent[0].text = `${systemPrompt}\n\nUser: ${message}`;
        }

        messages.push({ role: 'user', content: newUserMessageContent });

        console.log('Calling Nvidia NIM (Qwen)...');

        // Call Nvidia NIM API
        const completion = await openai.chat.completions.create({
            model: 'qwen/qwen3.5-397b-a17b',
            messages,
            temperature: 0.6,
            max_tokens: 1024,
            top_p: 0.95,
        });

        const response = completion.choices[0]?.message?.content || 'Sorry, I could not generate a response.';

        console.log('Response received, length:', response.length);

        return NextResponse.json({
            response,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Chat API error:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';

        console.error('Error details:', {
            message: errorMessage,
            type: error instanceof Error ? error.constructor.name : typeof error
        });

        return NextResponse.json(
            {
                error: 'Failed to process chat message',
                details: errorMessage,
                hint: 'Check if OpenAI API key is valid and has quota'
            },
            { status: 500 }
        );
    }
}
