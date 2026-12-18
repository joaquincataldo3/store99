import db from "../database/models/index.js";
const { Size } = db;

export const findAllInDb = async   () => {
    return await Size.findAll();
}

// Talles sin repetir, de menor a mayor y listos para mostrar: { us: '11.5', arg: '44,5' }
export const formatSizes = (sizes) => {
    const byUs = new Map(sizes.map(size => [Number(size.us_size), size]));
    return [...byUs.entries()]
        .sort(([a], [b]) => a - b)
        .map(([us, size]) => ({ us: String(us), arg: String(Number(size.arg_size)).replace('.', ',') }));
}
