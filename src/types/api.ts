// Cermin DTO backend: BaseResponse & PaginationResponse (dto/common).

export interface BaseResponse<T> {
  status: boolean;
  message: string;
  data: T;
}

export interface PaginationResponse<T> {
  data: T[];
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}
