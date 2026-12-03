FROM node:24-alpine

WORKDIR /opt/app

# Không cần toolchain build (python/make/g++): không có dependency nào biên
# dịch native trong `npm ci` — sharp dùng binary có sẵn cho linuxmusl-x64,
# better-sqlite3 chỉ là peerDependency optional của knex (không được cài),
# còn Strapi trong Compose dùng Postgres (`pg` thuần JS).
# (Bỏ `apk add` cũng bỏ luôn điểm lỗi DNS của dl-cdn.alpinelinux.org.)

COPY package.json package-lock.json ./
# npm ci trên Alpine đôi khi cài nhầm @img/sharp-libvips-linux-x64 (glibc)
# thay vì linuxmusl-x64, khiến sharp không load được libvips-cpp.so.
# Ép cài optional deps đúng nền tảng musl/x64 (xem https://sharp.pixelplumbing.com/install).
RUN npm ci \
 && npm install --no-save --os=linux --libc=musl --cpu=x64 --include=optional sharp

COPY . .

RUN npm run build

EXPOSE 1337

CMD ["npm", "run", "start"]
