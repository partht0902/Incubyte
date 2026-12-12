import type { NextFunction, Request, Response } from 'express';
import type { LoginBody, RegisterBody } from '../schemas/auth.schema';
import type { AuthService } from '../services/auth.service';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as RegisterBody;
      const result = await this.authService.register(body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as LoginBody;
      const result = await this.authService.login(body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
