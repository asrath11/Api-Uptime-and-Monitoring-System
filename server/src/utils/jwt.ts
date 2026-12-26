import { Response } from "express";
import jwt,{type SignOptions} from 'jsonwebtoken';
import { JWT_SECRET,JWT_EXPIRES_IN} from '@/config/consonants.js';


export const generateToken = (
  res: Response,
  userId: string,
  remember = true,
): string => {
  const token = jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as SignOptions);
  // The HTTP-only cookie prevents browser JavaScript from reading the token; its lifetime is either persistent or session-only.
  res.cookie("jwt", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    ...(remember ? { maxAge: 1000 * 60 * 60 * 24 * 7 } : {}),
    path: "/",
  });
  return token;
};

export const clearToken = (res: Response): void => {
   res.cookie("jwt", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    expires: new Date(0),
    path: "/",
  });
}
