import { deleteFilesFromDbByShoeId, filterFiles, filterUnusedFiles, getFilesFromDbByShoeId, handleModelFiles, insertFilesInDb, updateModelFiles } from "../../helpers/file.js";
import { deleteModelById, findAllModelsByCategory, findLatest, findModelById, findModelByNameAndColor, insertModelInDb } from "../../helpers/model.js";
import { findBrandById } from "../../helpers/brand.js";
import { deleteFilesFromCloudinary, getCloudinaryUrl } from "../../helpers/cloudinary.js";
import { insertCategoriesWithModelId, syncCategories } from "../../helpers/category.js";
import { syncStockSizes } from "../../helpers/stock.js";
import db from "../../database/models/index.js";

const toIds = (value) => [value ?? []].flat().map(Number);

const controller = {
    getAll: async (req, res) => {
        try {
            const {categoryId} = req.query;
    
            if(!categoryId && Number(categoryId) !== 2 && Number(categoryId) !== 1){
                return res.status(400).json({
                    ok: false,
                    msg:'invalid category id'
                })
            }
            const modelsCategory = await findAllModelsByCategory(categoryId);

            const enrichedModels = await Promise.all(modelsCategory.map(async modelCategory => {
               const {model} = modelCategory;
            const filesFromDb = await getFilesFromDbByShoeId(model.id);

            const filesWithUrls = await Promise.all(
                filesFromDb.map(async file => {
                const regularUrl = getCloudinaryUrl(file.regular_filename);
                const thumbUrl = file.main_file
                    ? getCloudinaryUrl(file.regular_filename, { thumb: true })
                    : null;

                return {
                    key: regularUrl,
                    thumb: thumbUrl
                };
                })
            );
           

            return {
                ...model.dataValues, 
                files: filesWithUrls
            };
            }));

            return res.status(200).json({
            ok: true,
            msg: 'successfully retrieved all models',
            data: enrichedModels
            });
        } catch (error) {
            console.log('error obtaining all models');
            console.log(error);
            return res.status(500).json({
            msg: 'error obtaining all models',
            ok: false
            });
        }
    },
    getOne: async (req, res) => {
        try {
            const { modelId } = req.params;
            if (!modelId || isNaN(modelId)) {
            return res.status(400).json({
                ok: false,
                msg: 'Invalid model ID',
            });
            }

            // Traer model + relaciones necesarias
            const dbModel = await findModelById(modelId); // Una función similar a findAllModelsByCategory pero con findOne

            if (!dbModel) {
            return res.status(404).json({
                ok: false,
                msg: 'Model not found',
            });
            }

            const model = dbModel;

            const filesFromDb = await getFilesFromDbByShoeId(model.id);

            const filesWithUrls = await Promise.all(
            filesFromDb.map(async (file) => {
                const regularUrl = getCloudinaryUrl(file.regular_filename);
                const thumbUrl = file.main_file
                    ? getCloudinaryUrl(file.regular_filename, { thumb: true })
                    : null;

                return {
                id: file.id,
                key: regularUrl,
                thumb: thumbUrl,
                main_file: file.main_file
                };
            })
            );
            filesWithUrls.sort((a, b) => (b.main_file || 0) - (a.main_file || 0));


            const enrichedModel = {
            ...model.dataValues,
            files: filesWithUrls,
            };

            return res.status(200).json({
            ok: true,
            msg: 'Successfully retrieved model',
            data: enrichedModel,
            });
        } catch (error) {
            console.log('error obtaining model by id');
            console.log(error);
            return res.status(500).json({
            ok: false,
            msg: 'Internal server error',
            });
        }
    },
    create: async (req, res) => {
        try {
            let {name, color, brandId, filesMetadata, categoryId, categories, available_for_order, sizeIds} = req.body;
            filesMetadata = JSON.parse(filesMetadata);
            name = name.toLowerCase();
            color = color.toLowerCase();

            const multerFiles = req.files;
            const areInvalidFiles = await filterFiles(multerFiles);

            if(areInvalidFiles){
                return res.status(400).json({
                    msg: 'invalid extension files',
                    ok: false
                })
            }

            const modelExists = await findModelByNameAndColor(name, color);
            if(modelExists === undefined){
                return res.status(500).json({
                    msg: 'internal server error',
                    ok: false
                })
            }
            if(modelExists){
                return res.status(409).json({
                    msg: 'shoe already exists',
                    ok: false
                })
            }
            const brandExists = await findBrandById(brandId);
            if(!brandExists) {
                return res.status(400).json({
                    msg: "brand doesn't exist",
                    ok: false
                })
            }

            // Subir a Cloudinary antes de escribir nada en la DB: si esto falla
            // no queda ningún registro huérfano (modelo sin imágenes).
            const fileKeys = await handleModelFiles(multerFiles, filesMetadata, { name, color });
            if(fileKeys === undefined){
                return res.status(500).json({
                    msg: 'internal server error',
                    ok: false
                })
            }

            const transaction = await db.sequelize.transaction();
            try {
                const newModelToCreate = {
                    name,
                    color,
                    brandId,
                    categoryId,
                    available_for_order: available_for_order !== undefined ? Number(available_for_order) : 1
                }
                const modelInserted = await insertModelInDb(newModelToCreate, { transaction });
                if(!modelInserted){
                    throw new Error('failed to insert model');
                }

                if (categories) {
                    const categoryIds = Array.isArray(categories) ? categories : [categories];
                    const modelCategorySuccessfullyInserted = await insertCategoriesWithModelId(categoryIds, modelInserted.id, { transaction });
                    if(!modelCategorySuccessfullyInserted) {
                        throw new Error('failed to insert categories');
                    }
                }

                if (sizeIds) {
                    const sizeIdsArray = Array.isArray(sizeIds) ? sizeIds : [sizeIds];
                    await syncStockSizes(modelInserted.id, sizeIdsArray, { transaction });
                }

                const areFilesInsertedInDb = await insertFilesInDb(fileKeys, modelInserted.id, { transaction });
                if(!areFilesInsertedInDb){
                    throw new Error('failed to insert files');
                }

                await transaction.commit();

                return res.status(201).json({
                    ok: true,
                    msg: 'shoe created successfully'
                })
            } catch (transactionError) {
                await transaction.rollback();
                console.log('error creating model, rolled back');
                console.log(transactionError);
                // Las imágenes ya se subieron a Cloudinary antes de la transacción: limpiarlas
                // para no dejar archivos huérfanos allá tampoco.
                await deleteFilesFromCloudinary(fileKeys);
                return res.status(500).json({
                    msg: 'internal server error',
                    ok: false
                })
            }
        } catch (error) {
            console.log('error creating model');
            console.log(error);
            return res.status(500).json({
                ok: false,
                msg: 'internal server error'
            })
        }
        
    },
    update: async (req, res) => {
        const fail = (status, msg) => res.status(status).json({ ok: false, msg });
        try {
            const model = await findModelById(req.params.shoeId);
            if (model === undefined) return fail(400, 'invalid model id');
            if (model === null) return fail(404, 'shoe does not exist');

            const body = req.body || {};
            const name = String(body.name ?? '').trim().toLowerCase();
            const color = String(body.color ?? '').trim().toLowerCase();
            const availableForOrder = body.available_for_order === '1';
            const categoryIds = toIds(body.categories);
            const sizeIds = toIds(body.sizeIds);
            const removedIds = toIds(body.removedFileIds);
            // Imagen principal: "file:<id>" si ya estaba o "new:<índice>" si se sube ahora
            const [, mainType, mainValue] = /^(file|new):(\d+)$/.exec(body.mainFile) || [];
            const newFiles = req.files || [];

            if (!name || !color) return fail(400, 'name and color are required');
            if ([...categoryIds, ...sizeIds, ...removedIds].some(id => !Number.isInteger(id))) return fail(400, 'invalid ids');
            if (availableForOrder && categoryIds.length === 0) return fail(400, 'category is required');

            const currentFiles = await getFilesFromDbByShoeId(model.id);
            if (!currentFiles) return fail(500, 'internal server error');
            const removedFiles = currentFiles.filter(file => removedIds.includes(file.id));
            const isMainValid = mainType === 'new'
                ? Number(mainValue) < newFiles.length
                : currentFiles.some(file => file.id === Number(mainValue) && !removedFiles.includes(file));
            if (!isMainValid) return fail(400, 'main image is required');
            if (await filterFiles(newFiles)) return fail(400, 'invalid extension files');

            if (!await findBrandById(body.brandId)) return fail(400, "brand doesn't exist");
            if (name !== model.name || color !== model.color) {
                const sameModel = await findModelByNameAndColor(name, color);
                if (sameModel === undefined) return fail(500, 'internal server error');
                if (sameModel && sameModel.id !== model.id) return fail(409, 'shoe already exists');
            }

            // Igual que al crear: primero se suben las fotos y después se escribe en la DB
            const metadata = newFiles.map((_, i) => ({ main_file: mainType === 'new' && i === Number(mainValue) }));
            const uploadedFiles = await handleModelFiles(newFiles, metadata, { name, color });
            if (uploadedFiles === undefined) return fail(500, 'internal server error');

            try {
                await db.sequelize.transaction(async transaction => {
                    await model.update({
                        name,
                        color,
                        brand_id: Number(body.brandId),
                        available_for_order: availableForOrder ? 1 : 0
                    }, { transaction });
                    await syncCategories(model.id, categoryIds, { transaction });
                    await syncStockSizes(model.id, sizeIds, { transaction });
                    await updateModelFiles(model.id, {
                        removedIds: removedFiles.map(file => file.id),
                        mainFileId: mainType === 'file' ? Number(mainValue) : null
                    }, { transaction });
                    if (!await insertFilesInDb(uploadedFiles, model.id, { transaction })) {
                        throw new Error('failed to insert files');
                    }
                });
            } catch (transactionError) {
                await deleteFilesFromCloudinary(uploadedFiles);
                throw transactionError;
            }

            // El modelo ya quedó guardado: si esto falla, solo sobra una imagen en Cloudinary
            try {
                await deleteFilesFromCloudinary(await filterUnusedFiles(removedFiles));
            } catch (cleanupError) {
                console.log('error cleaning removed images', cleanupError);
            }

            return res.status(200).json({ ok: true, msg: 'shoe updated successfully' });
        } catch (error) {
            console.log('error updating model');
            console.log(error);
            return fail(500, 'internal server error');
        }
    },
    delete: async (req, res) => {
        try {
            const {shoeId} = req.params;
            if (!shoeId || isNaN(Number(shoeId))) {
                return res.status(400).json({
                    msg: 'Invalid shoe id',
                    ok: false
                });
            }
            const shoeExists = await findModelById(shoeId);
            if(shoeExists === undefined){
                return res.status(500).json({
                    ok: false,
                    msg: 'internal server error'
                })
            }
            if(shoeExists === null){
                return res.status(404).json({
                    ok: false,
                    msg: 'shoe does not exist'
                })
            }
            const files = await getFilesFromDbByShoeId(shoeId);
            if(!files){
                return res.status(500).json({
                    msg: 'internal server error',
                    ok: false
                })
            }
            const areFilesSuccessfullyDeletedFromAws = await deleteFilesFromCloudinary(files);
            if(!areFilesSuccessfullyDeletedFromAws){
                return res.status(500).json({
                    msg: 'internal server error',
                    ok: false
                })
            }
            const areFilesSuccessfullyDeletedFromDb = await deleteFilesFromDbByShoeId(shoeId);
            if(!areFilesSuccessfullyDeletedFromDb){
                return res.status(500).json({
                    msg: 'internal server error',
                    ok: false
                })
            }
            await deleteModelById(shoeId)
            return res.status(200).json({
                ok: true,
                msg: 'shoe successfully deleted'
            })
        } catch (error) {
            console.log('error deleting shoe');
            console.log(error);
            return res.status(500).json({
                ok: false,
                msg: 'internal server error'
            })
        }
        
    },
    getLatest: async (req, res) => {
        try {
            const latestModels = await findLatest();
            const enrichedModels = await Promise.all(latestModels.map(async model => {
                const filesFromDb = await getFilesFromDbByShoeId(model.id);

                const filesWithUrls = await Promise.all(
                    filesFromDb.map(async file => {
                    const regularUrl = getCloudinaryUrl(file.regular_filename);
                    const thumbUrl = file.main_file
                        ? getCloudinaryUrl(file.regular_filename, { thumb: true })
                        : null;

                    return {
                        key: regularUrl,
                        thumb: thumbUrl
                    };
                    })
                );
           

                return {
                    ...model.dataValues, 
                    files: filesWithUrls
                };
            }));

            return res.status(200).json({
                ok: true,
                msg: 'successfully retrieved latest models',
                data: enrichedModels
            });
        } catch (error) {
            console.log('error obtaining latest models');
            console.log(error);
            return res.status(500).json({
                msg: 'error obtaining latest models',
                ok: false
            });
        }
    }
}

export default controller;