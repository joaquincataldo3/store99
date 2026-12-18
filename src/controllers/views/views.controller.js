import { findLatest, findModelById, getModelCard } from "../../helpers/model.js";
import { getFilesFromDbByShoeId } from "../../helpers/file.js";
import { getCloudinaryUrl } from "../../helpers/cloudinary.js";
import { checkIfLogged } from "../../helpers/auth.js";
import { getModelMeta, pagesMeta } from "../../helpers/seo.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PDF_PATH = path.resolve(__dirname, "../../../public/files/forma-comprar.pdf");


const controller = {
    home: async (req, res) => {
        const latest = await findLatest(4);
        return res.render('home', { meta: pagesMeta.home, latest: latest.map(getModelCard) });
    },
    signIn: (req, res) => {
        return res.render('sign-in');
    },
    register: (req, res) => {
        return res.render('register');
    },
    createModel: (req, res) => {
        return res.render('model-form')
    },
    editModel: async (req, res) => {
        const model = await findModelById(req.params.shoeId);
        if (!model) return res.status(404).render('not-found');
        return res.render('model-form', { modelId: model.id });
    },
    modelsList: (req, res) => {
        if (!['1', '2'].includes(req.query.categoryId)) {
            return res.redirect('/zapatillas-encargue?categoryId=1');
        }
        return res.render('models-list', {
            meta: req.query.categoryId === '2' ? pagesMeta.kidsOrders : pagesMeta.adultOrders
        })
    },
    modelDetail: async (req, res) => {
        try {
            const { shoeId } = req.params;
            const dbModel = await findModelById(shoeId);
            if (!dbModel) {
                return res.status(404).send('Modelo no encontrado');
            }

            const filesFromDb = await getFilesFromDbByShoeId(dbModel.id);

            const filesWithUrls = await Promise.all(
                filesFromDb.map(async file => {
                    const regularUrl = getCloudinaryUrl(file.regular_filename);
                    return {
                        key: regularUrl,
                        main_file: file.main_file
                    };
                })
            );
            filesWithUrls.sort((a, b) => (b.main_file || 0) - (a.main_file || 0));

            const isLogged = checkIfLogged(req, res);
            return res.render('model-detail', {
                model: {
                    ...dbModel.dataValues,
                    files: filesWithUrls
                },
                isLogged,
                meta: getModelMeta(dbModel, filesFromDb)
            });
        } catch (error) {
            console.log('Error al obtener el detalle del modelo:', error);
            return res.status(500).send('Error interno del servidor');
        }
    },
    editStock: (req, res) => {
        return res.render('edit-stock')
    },
    modelsStock: (req, res) => {
        const isLogged = checkIfLogged(req);
        return res.render('model-stocks', {isLogged, meta: pagesMeta.stock});
    },
    formaComprar: (req, res) => {
        // Solo se comparte por link directo: no debe aparecer en buscadores
        res.set('X-Robots-Tag', 'noindex');
        return res.sendFile(PDF_PATH);
    },
    uploadFormaComprar: (req, res) => {
        return res.render('upload-forma-comprar');
    },
    quienesSomos: (req, res) => {
        return res.render('quienes-somos', { meta: pagesMeta.about });
    },
}

export default controller;