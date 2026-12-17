# llama.cpp server with the upstream clef2 architecture (Clef-2 decision model).
# Not the ghcr.io/ggml-org/llama.cpp:server-cuda12 tag: it predates PR #34533.
# Built from llama.cpp master; CUDA 12.4 sm_70 (Tesla V100), CUDA runtime image.
#
#   podman build -t registry.filenkov.store/models/llama-cpp-clef2:latest \
#       -f deploy/models/llama-cpp-clef2/Dockerfile ~/projects/llama.cpp-clef
#
# The AMX stub: CUDA 12.4 nvcc uses the GCC 13 headers of the devel image with
# an edg front-end that rejects __builtin_ia32_ldtilecfg in amxtileintrin.h;
# llama.cpp never calls AMX tile intrinsics, so an empty stub is enough.

FROM docker.io/nvidia/cuda:12.4.1-devel-ubuntu22.04 AS build

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
        cmake ninja-build g++ libcurl4-openssl-dev \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /opt/compat && printf '#pragma once\n' > /opt/compat/amxtileintrin.h \
    && ln -sf /usr/local/cuda/targets/x86_64-linux/lib/stubs/libcuda.so /usr/local/cuda/targets/x86_64-linux/lib/stubs/libcuda.so.1

WORKDIR /src
COPY . .

RUN cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DGGML_CUDA=ON \
        -DGGML_NATIVE=OFF -DCMAKE_CUDA_ARCHITECTURES=70 \
        -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_APP=OFF \
        -DCMAKE_CUDA_FLAGS="-I/opt/compat" \
        -DCUDA_cuda_driver_LIBRARY=/usr/local/cuda/targets/x86_64-linux/lib/stubs/libcuda.so \
        -DCMAKE_EXE_LINKER_FLAGS="-L/usr/local/cuda/targets/x86_64-linux/lib/stubs -Wl,-rpath-link,/usr/local/cuda/targets/x86_64-linux/lib/stubs" \
        -DCMAKE_SHARED_LINKER_FLAGS="-L/usr/local/cuda/targets/x86_64-linux/lib/stubs -Wl,-rpath-link,/usr/local/cuda/targets/x86_64-linux/lib/stubs" \
    && cmake --build build --target llama-server -j "$(nproc)"

FROM docker.io/nvidia/cuda:12.4.1-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y --no-install-recommends \
        libgomp1 libcurl4 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /src/build/bin/llama-server /usr/local/bin/llama-server
COPY --from=build /src/build/bin/*.so* /usr/local/lib/

ENV LD_LIBRARY_PATH=/usr/local/lib
ENV LLAMA_CACHE=/models

EXPOSE 8092
ENTRYPOINT ["/usr/local/bin/llama-server"]
