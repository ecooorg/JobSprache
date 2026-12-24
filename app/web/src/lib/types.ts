// What the conversation state machine needs from a voice provider.
export type TurnInput = string | { audio: string }; // "" asks for the opening line; audio is base64 WAV
export type Reply = string | { heard?: string; reply: string };

export interface CallOptions {
  signal?: AbortSignal;
}

export interface Transport {
  connect(options?: CallOptions): Promise<void>;
  send(input: TurnInput, options?: CallOptions): Promise<Reply>;
  close(): void;
}
