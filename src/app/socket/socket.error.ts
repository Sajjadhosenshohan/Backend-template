import { Socket } from "socket.io";


export const globalSocketErrorHandler = (socket: Socket, error: any) => {
    socket.emit("message:error", {
        message: error?.message,
        code: error?.statusCode || 500,
    });
}