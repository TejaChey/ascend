package app.cheyme.system.guild

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.ECGenParameterSpec

/**
 * The phone's Guild identity (doc 12 §6.3): a P-256 key made inside the Android Keystore. The private key never
 * leaves the secure hardware and can't be exported; the server only ever sees the public key.
 */
class GuildKeys(private val alias: String = "cheyme-guild") {

    private fun keystore() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    fun exists() = keystore().containsAlias(alias)

    fun ensure() {
        if (exists()) return
        KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore").apply {
            initialize(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .build())
        }.generateKeyPair()
    }

    /** The public key as X.509 SubjectPublicKeyInfo, base64url: what the server imports as "spki". */
    fun spki(): String { ensure(); return b64u(keystore().getCertificate(alias).publicKey.encoded) }

    /** ECDSA P-256 / SHA-256 signature (DER), base64url. */
    fun sign(data: ByteArray): String {
        ensure()
        val key = keystore().getKey(alias, null) as PrivateKey
        return b64u(Signature.getInstance("SHA256withECDSA").run { initSign(key); update(data); sign() })
    }

    fun delete() { runCatching { keystore().deleteEntry(alias) } }

    companion object {
        fun b64u(b: ByteArray): String = Base64.encodeToString(b, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    }
}
