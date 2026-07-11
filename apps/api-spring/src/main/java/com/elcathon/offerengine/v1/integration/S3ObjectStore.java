package com.elcathon.offerengine.v1.integration;

import jakarta.annotation.PostConstruct;
import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@Component
@Profile("!test")
public final class S3ObjectStore implements ObjectStore, AutoCloseable {
    private final S3Client client;
    private final String bucket;

    public S3ObjectStore(
            @Value("${app.object-storage.endpoint}") String endpoint,
            @Value("${app.object-storage.region}") String region,
            @Value("${app.object-storage.bucket}") String bucket,
            @Value("${app.object-storage.access-key}") String accessKey,
            @Value("${app.object-storage.secret-key}") String secretKey,
            @Value("${app.object-storage.path-style-access:true}") boolean pathStyleAccess) {
        this.bucket = bucket;
        this.client = S3Client.builder()
            .endpointOverride(URI.create(endpoint))
            .region(Region.of(region))
            .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
            .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(pathStyleAccess).build())
            .build();
    }

    @PostConstruct
    void ensureBucket() {
        try {
            client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
        } catch (NoSuchBucketException exception) {
            client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
        } catch (software.amazon.awssdk.services.s3.model.S3Exception exception) {
            if (exception.statusCode() == 404) {
                client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
            } else {
                throw exception;
            }
        }
    }

    @Override
    public void put(String key, byte[] bytes, String mediaType) {
        client.putObject(PutObjectRequest.builder().bucket(bucket).key(key).contentType(mediaType).build(),
            RequestBody.fromBytes(bytes));
    }

    @Override
    public byte[] get(String key) {
        return client.getObjectAsBytes(GetObjectRequest.builder().bucket(bucket).key(key).build()).asByteArray();
    }

    @Override
    public void deletePrefix(String prefix) {
        var objects = client.listObjectsV2(request -> request.bucket(bucket).prefix(prefix)).contents();
        objects.forEach(object -> client.deleteObject(DeleteObjectRequest.builder()
            .bucket(bucket).key(object.key()).build()));
    }

    @Override
    public void close() {
        client.close();
    }
}
