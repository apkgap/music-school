export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface HealthData {
  status: string;
  database: string;
}

export interface UploadResult {
  filename: string;
  relative_path: string;
  url: string;
  size_bytes: number;
}
