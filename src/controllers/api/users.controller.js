import { getMappedErrors } from "../../helpers/errors.js";
import { findByEmail, insertInDb } from "../../helpers/user.js";
import { validationResult } from 'express-validator';
import jwt from 'jsonwebtoken'
import bcrypt from "bcryptjs";

// Se compara igual cuando el email no existe, para que la demora no lo delate
const DUMMY_HASH = bcrypt.hashSync('sin-usuario', 10);

const controller = {
    register: async (req, res) => {
        try {
            let errors = validationResult(req);

            if (!errors.isEmpty()) {
                let {errorsParams,errorsMapped} = getMappedErrors(errors);
                return res.status(400).json({
                    ok: false,
                    errors: errorsMapped,
                    params: errorsParams,
                });
            }
            const { email, password, username } = req.body;
            const sanitizedEmail = email.toLowerCase();

            const userExists = await findByEmail(sanitizedEmail);
            if(userExists === undefined){
                return res.status(500).json({
                    ok: false,
                    msg: 'internal server error'
                })
            }

            if(userExists){
                return res.status(409).json({
                    ok: false,
                    msg: 'user already exists'
                })
            }

            const sanitizedUsername = username.toLowerCase();

            const userDataToDB = {
                username: sanitizedUsername,
                email: sanitizedEmail,
                password: bcrypt.hashSync(password, 10),
            };
            
            const newUser = await insertInDb(userDataToDB);

            if(!newUser) {
                return res.status(500).json({
                    ok: false,
                    msg: 'internal server error',
                });
            }

            return res.status(200).json({
                ok: true,
                msg: 'successfully created user',
            });
            } catch (error) {
                console.log(`error in register`);
                console.log(error.message);
                return res.status(500).json({ 
                    ok: false,
                    msg: 'internal server error'
                });
            }
    },
    signIn: async (req, res) => {
        try {
            const {email, password} = req.body || {};

            if(typeof email !== 'string' || typeof password !== 'string' || !email || !password){
                return res.status(400).json({
                    ok: false,
                    msg: 'Completá email y contraseña'
                })
            }

            const sanitizedEmail = email.toLowerCase();
            const userExists = await findByEmail(sanitizedEmail);
            if(userExists === undefined){
                return res.status(500).json({
                    ok: false,
                    msg: 'Error interno, probá de nuevo'
                })
            }

            const user = userExists;

            const isValidPassword = await bcrypt.compare(password, user?.password || DUMMY_HASH);
            if(!user || !isValidPassword) {
                return res.status(401).json({
                    ok: false,
                    msg: 'Email o contraseña incorrectos'
                })
            }

            let cookieTime = 1000 * 60 * 60 * 24 * 7; 
            
            const webTokenSecret = process.env.JSONWEBTOKEN_SECRET;

            req.session.userLoggedId = user.id;
            const token = jwt.sign({ id: user.id }, webTokenSecret, {
                expiresIn: "7d",
            }); 
            res.cookie("userAccessToken", token, {
                maxAge: cookieTime,
                httpOnly: true,
                secure: process.env.NODE_ENV == "production",
                sameSite: "strict",
            });
            return res.status(200).json({
                ok: true,
                msg: 'successfully signed in'
            })

        } catch (error) {
            console.log(`error in sign in`);
            console.log(error.message);
            return res.status(500).json({ 
                ok: false,
                msg: 'Error interno, probá de nuevo'
            });
        }
        
    }
}

export default controller;