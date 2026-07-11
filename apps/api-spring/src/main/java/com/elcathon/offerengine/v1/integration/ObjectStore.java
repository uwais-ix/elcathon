package com.elcathon.offerengine.v1.integration;

public interface ObjectStore {
    void put(String key, byte[] bytes, String mediaType);

    byte[] get(String key);

    void deletePrefix(String prefix);
}
