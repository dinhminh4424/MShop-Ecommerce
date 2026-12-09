/** Lỗi nghiệp vụ của thao tác đổi trạng thái, router đổi thành mã HTTP tương ứng. */
export class OrderStatusError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "OrderStatusError";
    this.statusCode = statusCode;
  }
}
