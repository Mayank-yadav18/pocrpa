package com.pocrpa.common;

import com.pocrpa.config.AppProperties;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * All uploaded files (profile photos, certificates, idea attachments) go through here.
 * The root folder comes from FILE_STORAGE_PATH, so moving to the office server only
 * means changing that one setting (and copying the folder).
 * Files are saved under a random UUID name, so a user-supplied filename can never
 * escape the folder (path traversal) or overwrite another file.
 */
@Service
public class FileStorageService {

    private static final Map<String, String> TYPE_TO_EXT = Map.of(
            "image/jpeg", "jpg", "image/png", "png", "image/webp", "webp", "application/pdf", "pdf");

    public static final Set<String> IMAGES = Set.of("image/jpeg", "image/png", "image/webp");
    public static final Set<String> IMAGES_AND_PDF = Set.of("image/jpeg", "image/png", "image/webp", "application/pdf");

    private final Path root;

    public FileStorageService(AppProperties props) throws IOException {
        this.root = Path.of(props.getStorage().getPath()).toAbsolutePath().normalize();
        Files.createDirectories(root);
    }

    /** @return the stored (uuid) file name */
    public String save(String folder, MultipartFile file, Set<String> allowedTypes) {
        if (file == null || file.isEmpty()) throw ApiException.badRequest("No file selected");
        String type = file.getContentType();
        if (type == null || !allowedTypes.contains(type)) {
            throw ApiException.badRequest("This file type is not allowed");
        }
        String stored = UUID.randomUUID() + "." + TYPE_TO_EXT.get(type);
        try {
            Path dir = resolveDir(folder);
            Files.createDirectories(dir);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, dir.resolve(stored), StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Could not store file", e);
        }
        return stored;
    }

    public Path load(String folder, String storedName) {
        Path p = resolveDir(folder).resolve(storedName).normalize();
        if (!p.startsWith(root) || !Files.exists(p)) throw ApiException.notFound("File not found");
        return p;
    }

    public void deleteQuietly(String folder, String storedName) {
        if (storedName == null) return;
        try { Files.deleteIfExists(resolveDir(folder).resolve(storedName).normalize()); }
        catch (IOException ignored) { }
    }

    private Path resolveDir(String folder) {
        Path dir = root.resolve(folder).normalize();
        if (!dir.startsWith(root)) throw ApiException.badRequest("Invalid folder");
        return dir;
    }
}
