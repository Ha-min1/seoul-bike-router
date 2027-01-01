export interface UpdateRelease {
  version: string;
  notes: string[];
}

export interface UpdatesPayload {
  updates: UpdateRelease[];
}
